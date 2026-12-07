"""
Hurouf avatar server: a realistic talking avatar from one photo and a cloned voice.

Runs on a Google Colab GPU (T4 is enough) and is reached by the app through a
Cloudflare quick tunnel. The Colab notebook `colab/Hurouf_Avatar_Server_Colab.ipynb`
writes this file, installs the models and starts it.

Pipeline (the same output a HeyGen-style service gives, built from open models):
  text ──Chatterbox Multilingual (optionally copying a recorded voice)──▶ speech.wav
  photo + speech.wav ──SoulX-FlashHead 1.3B (audio-driven lip-sync)──▶ talking.mp4

Endpoints (every call needs the header  X-Hurouf-Token: <token>):
  GET  /health                 → models ready? GPU name, queue length
  POST /voices   (file)        → { voice_id, seconds }     reference voice, 6–30 s
  POST /avatars  (file)        → { avatar_id }             a clear face photo
  POST /tts      {text, lang, voice_id?}           → audio/wav (seconds; no voice_id = default voice)
  POST /videos   {text, lang, voice_id, avatar_id} → { job_id }  (minutes on a T4)
  GET  /jobs/{id}              → { status, position, elapsed, error }
  GET  /jobs/{id}/video        → video/mp4 (H.264 + AAC, plays in every browser)

Fast lip-sync (MuseTalk v1.5, seconds instead of minutes; needs cell "MuseTalk" in Colab):
  POST /lipsync/prepare {avatar_id}                       → { frames }  once per photo (or clip)
  POST /talk            {text, lang, voice_id?, avatar_id} → video/mp4  speech + moving lips
  POST /talk/audio      (form: avatar_id, file)           → video/mp4  lips for any speech file
                                                                       (e.g. ElevenLabs or bank audio)

Nothing is kept after the Colab session ends. Use only photos and voices you have
permission to use.
"""

import json
import os
import secrets
import shutil
import subprocess
import threading
import time
import traceback
import uuid
from collections import OrderedDict

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

TOKEN = os.environ.get("HUROUF_TOKEN") or secrets.token_urlsafe(16)
DATA = os.environ.get("HUROUF_DATA", "/content/hurouf-server")
FLASHHEAD_REPO = os.environ.get("FLASHHEAD_REPO", "/content/SoulX-FlashHead")
FLASHHEAD_CKPT = os.environ.get("FLASHHEAD_CKPT", "/content/models/SoulX-FlashHead-1_3B")
WAV2VEC_DIR = os.environ.get("WAV2VEC_DIR", "/content/models/wav2vec2-base-960h")
CHATTERBOX_PYTHON = os.environ.get("CHATTERBOX_PYTHON", "/content/cb-env/bin/python")
CHATTERBOX_WORKER = os.environ.get("CHATTERBOX_WORKER", os.path.join(os.path.dirname(os.path.abspath(__file__)), "chatterbox_worker.py"))
MUSETALK_REPO = os.environ.get("MUSETALK_REPO", "/content/MuseTalk")
MUSETALK_PYTHON = os.environ.get("MUSETALK_PYTHON", "/content/muse-env/bin/python")
MUSETALK_WORKER = os.environ.get("MUSETALK_WORKER", os.path.join(os.path.dirname(os.path.abspath(__file__)), "musetalk_worker.py"))
MAX_TEXT = 400
MAX_UPLOAD = 25 * 1024 * 1024

for sub in ("voices", "avatars", "audio", "videos", "tmp"):
    os.makedirs(os.path.join(DATA, sub), exist_ok=True)

app = FastAPI(title="Hurouf avatar server")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------- helpers


def check(token):
    if not token or not secrets.compare_digest(token, TOKEN):
        raise HTTPException(status_code=401, detail="bad token")


def new_id():
    return uuid.uuid4().hex[:12]


def safe_id(value):
    value = str(value or "")
    if not value.isalnum() or len(value) > 32:
        raise HTTPException(status_code=400, detail="bad id")
    return value


def ffmpeg(*args):
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *args],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )


def seconds_of(path):
    try:
        import soundfile as sf

        info = sf.info(path)
        return round(info.frames / info.samplerate, 2)
    except Exception:
        return None


async def save_upload(upload, dest):
    size = 0
    with open(dest, "wb") as out:
        while True:
            chunk = await upload.read(1024 * 1024)
            if not chunk:
                break
            size += len(chunk)
            if size > MAX_UPLOAD:
                raise HTTPException(status_code=413, detail="file too large")
            out.write(chunk)
    return size


# ---------------------------------------------------------------- Chatterbox voice

_tts = None  # the worker process once it says it is ready
_tts_error = None
_tts_lock = threading.Lock()


def load_tts():
    """Starts the warm Chatterbox worker (its own venv) and waits for it to load the model."""
    global _tts, _tts_error
    try:
        proc = subprocess.Popen(
            [CHATTERBOX_PYTHON, CHATTERBOX_WORKER],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
            bufsize=1,
        )
        first = _read_json_line(proc.stdout)
        if not first.get("ready"):
            raise RuntimeError(first.get("error") or "voice worker did not start")
        _tts = proc
        print(f"[hurouf] Chatterbox ready on {first.get('device')}", flush=True)
    except Exception as error:  # keep serving /health so the app can show the error
        _tts_error = f"{type(error).__name__}: {error}"
        traceback.print_exc()


def _read_json_line(stream):
    """Next JSON line from the voice worker; libraries may print plain lines first."""
    for line in iter(stream.readline, ""):
        line = line.strip()
        if line.startswith("{"):
            try:
                return json.loads(line)
            except ValueError:
                continue
    return {}


def synthesize(text, lang, voice_id, out_path):
    if _tts is None:
        raise RuntimeError(_tts_error or "voice model is still loading")
    ref = None
    if voice_id:
        ref = os.path.join(DATA, "voices", f"{voice_id}.wav")
        if not os.path.isfile(ref):
            raise HTTPException(status_code=404, detail="voice not found")
    request = {"id": new_id(), "text": text, "lang": lang, "ref": ref, "out": out_path}
    with _tts_lock:
        _tts.stdin.write(json.dumps(request, ensure_ascii=False) + "\n")
        _tts.stdin.flush()
        answer = _read_json_line(_tts.stdout)
    if not answer.get("ok"):
        raise RuntimeError(answer.get("error") or "voice worker stopped")
    return out_path


# ---------------------------------------------------------------- MuseTalk lip-sync

_muse = None
_muse_error = None
_muse_lock = threading.Lock()
_muse_prepared = set()


def musetalk_installed():
    return os.path.isfile(os.path.join(MUSETALK_REPO, "models", "musetalkV15", "unet.pth")) and os.path.isfile(MUSETALK_PYTHON)


def load_musetalk():
    """Starts the warm MuseTalk worker (its own venv) if MuseTalk is installed."""
    global _muse, _muse_error
    if not musetalk_installed():
        _muse_error = "MuseTalk is not installed: run the MuseTalk cell in Colab"
        return
    try:
        proc = subprocess.Popen(
            [MUSETALK_PYTHON, MUSETALK_WORKER],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
            bufsize=1,
            env=dict(os.environ, MUSETALK_REPO=MUSETALK_REPO),
        )
        first = _read_json_line(proc.stdout)
        if not first.get("ready"):
            raise RuntimeError(first.get("error") or "lip-sync worker did not start")
        _muse = proc
        _muse_error = None
        print(f"[hurouf] MuseTalk ready on {first.get('device')}", flush=True)
    except Exception as error:
        _muse_error = f"{type(error).__name__}: {error}"
        traceback.print_exc()


def muse_call(request):
    if _muse is None:
        raise HTTPException(status_code=503, detail=_muse_error or "lip-sync model is still loading")
    request = dict(request, id=new_id())
    with _muse_lock:
        _muse.stdin.write(json.dumps(request, ensure_ascii=False) + "\n")
        _muse.stdin.flush()
        answer = _read_json_line(_muse.stdout)
    if not answer.get("ok"):
        raise HTTPException(status_code=500, detail=(answer.get("error") or "lip-sync worker stopped")[:300])
    return answer


def avatar_source(avatar_id):
    """A clip of the face (head motion) wins over the still photo when one was uploaded."""
    for name in (f"{avatar_id}.mp4", f"{avatar_id}.png"):
        path = os.path.join(DATA, "avatars", name)
        if os.path.isfile(path):
            return path
    raise HTTPException(status_code=404, detail="photo not found: upload it again")


def ensure_prepared(avatar_id):
    if avatar_id not in _muse_prepared:
        muse_call({"op": "prepare", "avatar_id": avatar_id, "source": avatar_source(avatar_id)})
        _muse_prepared.add(avatar_id)


def lipsync(avatar_id, speech):
    ensure_prepared(avatar_id)
    speech16 = speech.rsplit(".", 1)[0] + "_16k.wav"
    ffmpeg("-i", speech, "-ar", "16000", "-ac", "1", speech16)
    out = os.path.join(DATA, "videos", f"talk_{new_id()}.mp4")
    muse_call({"op": "speak", "avatar_id": avatar_id, "audio": speech16, "out": out})
    return out


# ---------------------------------------------------------------- video jobs

JOBS = OrderedDict()
QUEUE = []
_queue_cv = threading.Condition()


def flashhead_ready():
    return os.path.isfile(os.path.join(FLASHHEAD_REPO, "generate_video.py")) and os.path.isdir(FLASHHEAD_CKPT)


def render_video(job):
    work = os.path.join(DATA, "tmp", job["id"])
    os.makedirs(work, exist_ok=True)
    speech = os.path.join(work, "speech.wav")
    speech16 = os.path.join(work, "speech_16k.wav")
    raw_video = os.path.join(work, "raw.mp4")
    final = os.path.join(DATA, "videos", f"{job['id']}.mp4")

    job["status"] = "voice"
    synthesize(job["text"], job["lang"], job["voice_id"], speech)
    ffmpeg("-i", speech, "-ar", "16000", "-ac", "1", speech16)

    job["status"] = "video"
    env = dict(os.environ, PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True")
    cmd = [
        "python", "generate_video.py",
        "--ckpt_dir", FLASHHEAD_CKPT,
        "--wav2vec_dir", WAV2VEC_DIR,
        "--model_type", "lite",
        "--cond_image", os.path.join(DATA, "avatars", f"{job['avatar_id']}.png"),
        "--audio_path", speech16,
        "--audio_encode_mode", "once",
        "--save_file", raw_video,
    ]
    result = subprocess.run(cmd, cwd=FLASHHEAD_REPO, env=env, capture_output=True, text=True)
    if result.returncode != 0 or not os.path.isfile(raw_video):
        tail = (result.stderr or result.stdout or "")[-600:]
        if "out of memory" in tail.lower():
            raise RuntimeError("GPU out of memory: use a shorter sentence or restart the Colab session")
        raise RuntimeError("video model failed: " + tail)

    # Re-encode and put the cloned voice on the track so every browser can play it.
    job["status"] = "encode"
    ffmpeg(
        "-i", raw_video, "-i", speech,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
        final,
    )
    shutil.rmtree(work, ignore_errors=True)
    return final


def worker():
    while True:
        with _queue_cv:
            while not QUEUE:
                _queue_cv.wait()
            job = QUEUE.pop(0)
        job["started"] = time.time()
        try:
            job["path"] = render_video(job)
            job["status"] = "done"
        except HTTPException as error:
            job["status"] = "error"
            job["error"] = str(error.detail)
        except Exception as error:
            job["status"] = "error"
            job["error"] = str(error)[:600]
            traceback.print_exc()
        job["finished"] = time.time()
        while len(JOBS) > 200:
            JOBS.popitem(last=False)


threading.Thread(target=load_tts, daemon=True).start()
threading.Thread(target=worker, daemon=True).start()
threading.Thread(target=load_musetalk, daemon=True).start()

# ---------------------------------------------------------------- routes


@app.get("/health")
def health(x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    gpu = None
    try:
        import torch

        if torch.cuda.is_available():
            gpu = torch.cuda.get_device_name(0)
    except Exception:
        pass
    return {
        "ok": True,
        "gpu": gpu,
        "voice_ready": _tts is not None,
        "voice_error": _tts_error,
        "video_ready": flashhead_ready(),
        "lipsync_ready": _muse is not None,
        "lipsync_error": _muse_error,
        "queue": len(QUEUE),
    }


@app.post("/voices")
async def add_voice(file: UploadFile = File(...), x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    voice_id = new_id()
    raw = os.path.join(DATA, "tmp", f"voice_{voice_id}")
    await save_upload(file, raw)
    out = os.path.join(DATA, "voices", f"{voice_id}.wav")
    try:
        # Mono 22 kHz, silence trimmed at the start, at most 30 seconds: a clean voice prompt.
        ffmpeg(
            "-i", raw, "-ac", "1", "-ar", "22050", "-t", "30",
            "-af", "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm",
            out,
        )
    except subprocess.CalledProcessError:
        raise HTTPException(status_code=400, detail="could not read the recording")
    finally:
        if os.path.exists(raw):
            os.remove(raw)
    seconds = seconds_of(out)
    if seconds is not None and seconds < 3:
        os.remove(out)
        raise HTTPException(status_code=400, detail="recording is too short (need 6+ seconds)")
    return {"voice_id": voice_id, "seconds": seconds}


@app.post("/avatars")
async def add_avatar(file: UploadFile = File(...), x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    avatar_id = new_id()
    raw = os.path.join(DATA, "tmp", f"photo_{avatar_id}")
    await save_upload(file, raw)
    out = os.path.join(DATA, "avatars", f"{avatar_id}.png")
    try:
        from PIL import Image, ImageOps

        image = ImageOps.exif_transpose(Image.open(raw)).convert("RGB")
        image.thumbnail((1024, 1024))
        image.save(out)
    except Exception:
        raise HTTPException(status_code=400, detail="could not read the photo")
    finally:
        if os.path.exists(raw):
            os.remove(raw)
    return {"avatar_id": avatar_id}


class TtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT)
    lang: str = "ar"
    voice_id: str | None = None


@app.post("/tts")
def tts(body: TtsRequest, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    voice_id = safe_id(body.voice_id) if body.voice_id else None
    out = os.path.join(DATA, "audio", f"{new_id()}.wav")
    try:
        synthesize(body.text.strip(), body.lang, voice_id, out)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=503, detail=str(error)[:300])
    return FileResponse(out, media_type="audio/wav")


class VideoRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT)
    lang: str = "ar"
    voice_id: str | None = None
    avatar_id: str


@app.post("/videos")
def create_video(body: VideoRequest, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    voice_id = safe_id(body.voice_id) if body.voice_id else None
    avatar_id = safe_id(body.avatar_id)
    if not os.path.isfile(os.path.join(DATA, "avatars", f"{avatar_id}.png")):
        raise HTTPException(status_code=404, detail="photo not found: upload it again")
    if voice_id and not os.path.isfile(os.path.join(DATA, "voices", f"{voice_id}.wav")):
        raise HTTPException(status_code=404, detail="voice not found: upload it again")
    if not flashhead_ready():
        raise HTTPException(status_code=503, detail="video model is not installed: run cell 1 in Colab")
    job = {
        "id": new_id(),
        "text": body.text.strip(),
        "lang": body.lang,
        "voice_id": voice_id,
        "avatar_id": avatar_id,
        "status": "queued",
        "created": time.time(),
    }
    JOBS[job["id"]] = job
    with _queue_cv:
        QUEUE.append(job)
        _queue_cv.notify()
    return {"job_id": job["id"]}


@app.get("/jobs/{job_id}")
def job_status(job_id: str, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    job = JOBS.get(safe_id(job_id))
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    position = next((i + 1 for i, queued in enumerate(QUEUE) if queued is job), 0)
    started = job.get("started")
    return {
        "status": job["status"],
        "position": position,
        "elapsed": round(time.time() - (started or job["created"]), 1),
        "error": job.get("error"),
    }


@app.get("/jobs/{job_id}/video")
def job_video(job_id: str, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    job = JOBS.get(safe_id(job_id))
    if not job or job.get("status") != "done":
        raise HTTPException(status_code=404, detail="video not ready")
    return FileResponse(job["path"], media_type="video/mp4")


# ---------------------------------------------------------------- fast lip-sync routes


class PrepareRequest(BaseModel):
    avatar_id: str


@app.post("/lipsync/prepare")
def lipsync_prepare(body: PrepareRequest, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    avatar_id = safe_id(body.avatar_id)
    _muse_prepared.discard(avatar_id)
    answer = muse_call({"op": "prepare", "avatar_id": avatar_id, "source": avatar_source(avatar_id)})
    _muse_prepared.add(avatar_id)
    return {"frames": answer.get("frames"), "seconds": answer.get("seconds")}


@app.post("/avatars/{avatar_id}/clip")
async def add_avatar_clip(avatar_id: str, file: UploadFile = File(...), x_hurouf_token: str = Header(None)):
    """Optional short clip of the same face (e.g. from SadTalker): gives head motion and blinks."""
    check(x_hurouf_token)
    avatar_id = safe_id(avatar_id)
    raw = os.path.join(DATA, "tmp", f"clip_{avatar_id}")
    await save_upload(file, raw)
    out = os.path.join(DATA, "avatars", f"{avatar_id}.mp4")
    try:
        ffmpeg("-i", raw, "-t", "8", "-r", "25", "-an", "-vf", "scale='min(720,iw)':-2", out)
    except subprocess.CalledProcessError:
        raise HTTPException(status_code=400, detail="could not read the clip")
    finally:
        if os.path.exists(raw):
            os.remove(raw)
    _muse_prepared.discard(avatar_id)
    return {"avatar_id": avatar_id}


class TalkRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT)
    lang: str = "ar"
    voice_id: str | None = None
    avatar_id: str


@app.post("/talk")
def talk(body: TalkRequest, x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    avatar_id = safe_id(body.avatar_id)
    voice_id = safe_id(body.voice_id) if body.voice_id else None
    speech = os.path.join(DATA, "audio", f"{new_id()}.wav")
    try:
        synthesize(body.text.strip(), body.lang, voice_id, speech)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=503, detail=str(error)[:300])
    return FileResponse(lipsync(avatar_id, speech), media_type="video/mp4")


@app.post("/talk/audio")
async def talk_audio(avatar_id: str = Form(...), file: UploadFile = File(...), x_hurouf_token: str = Header(None)):
    check(x_hurouf_token)
    avatar_id = safe_id(avatar_id)
    raw = os.path.join(DATA, "tmp", f"speech_{new_id()}")
    await save_upload(file, raw)
    speech = raw + ".wav"
    try:
        ffmpeg("-i", raw, "-ac", "1", "-ar", "24000", "-t", "60", speech)
    except subprocess.CalledProcessError:
        raise HTTPException(status_code=400, detail="could not read the audio")
    finally:
        if os.path.exists(raw):
            os.remove(raw)
    return FileResponse(lipsync(avatar_id, speech), media_type="video/mp4")
