#!/usr/bin/env python3
"""
Warm MuseTalk v1.5 worker: fast lip-sync for the Hurouf avatar.

Runs in its own venv on Colab (/content/muse-env, torch 2.0.1 + mmpose), next to the
MuseTalk repo (MUSETALK_REPO, default /content/MuseTalk). avatar_server.py talks to it
over stdin/stdout, one JSON object per line:

  -> {"id": "p1", "op": "prepare", "avatar_id": "nora", "source": "/path/photo.png|clip.mp4"}
  <- {"id": "p1", "ok": true, "frames": 50, "seconds": 9.1}
  -> {"id": "s1", "op": "speak", "avatar_id": "nora", "audio": "/path/speech.wav", "out": "/path/talk.mp4"}
  <- {"id": "s1", "ok": true, "frames": 92, "seconds": 3.4}

"prepare" runs face detection, face parsing and VAE encoding once per avatar (seconds);
"speak" only runs Whisper features + UNet + VAE decode, which is what makes MuseTalk
real-time. The source can be one photo (still head, moving mouth) or a short clip of the
same face (for example a SadTalker clip with head motion and blinks), which then loops.

MuseTalk code is MIT; its weights are released for any use. Its helper models (whisper,
sd-vae-ft-mse, dwpose, face-parse-bisent) keep their own licenses.
"""

import json
import os
import subprocess
import sys
import time
import traceback

REPO = os.environ.get("MUSETALK_REPO", "/content/MuseTalk")
FPS = int(os.environ.get("MUSETALK_FPS", "25"))
BATCH = int(os.environ.get("MUSETALK_BATCH", "16"))
EXTRA_MARGIN = 10
os.chdir(REPO)
sys.path.insert(0, REPO)


def reply(payload):
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    try:
        import cv2
        import numpy as np
        import torch
        from transformers import WhisperModel

        from musetalk.utils.audio_processor import AudioProcessor
        from musetalk.utils.blending import get_image_blending, get_image_prepare_material
        from musetalk.utils.face_parsing import FaceParsing
        from musetalk.utils.preprocessing import get_landmark_and_bbox
        from musetalk.utils.utils import datagen, load_all_model
    except Exception as error:
        reply({"ready": False, "error": f"import failed: {error}"})
        traceback.print_exc()
        return 1

    started = time.time()
    try:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        vae, unet, pe = load_all_model(
            unet_model_path="models/musetalkV15/unet.pth",
            vae_type="sd-vae",
            unet_config="models/musetalkV15/musetalk.json",
            device=device,
        )
        half = device.type == "cuda"
        if half:
            pe = pe.half()
            vae.vae = vae.vae.half()
            unet.model = unet.model.half()
        pe = pe.to(device)
        vae.vae = vae.vae.to(device)
        unet.model = unet.model.to(device)
        dtype = unet.model.dtype
        timesteps = torch.tensor([0], device=device)
        audio_processor = AudioProcessor(feature_extractor_path="models/whisper")
        whisper = WhisperModel.from_pretrained("models/whisper").to(device=device, dtype=dtype).eval()
        whisper.requires_grad_(False)
        parser = FaceParsing(left_cheek_width=90, right_cheek_width=90)
    except Exception as error:
        reply({"ready": False, "error": f"model load failed: {error}"})
        traceback.print_exc()
        return 1
    reply({"ready": True, "device": str(device), "load_seconds": round(time.time() - started, 1)})

    avatars = {}

    def read_source(path):
        """Frames (BGR) from a photo or a short clip; long clips are cut to 8 s."""
        if os.path.splitext(path)[1].lower() in (".png", ".jpg", ".jpeg", ".webp"):
            image = cv2.imread(path)
            if image is None:
                raise ValueError("could not read the photo")
            return [image]
        frames = []
        cap = cv2.VideoCapture(path)
        while len(frames) < FPS * 8:
            ok, frame = cap.read()
            if not ok:
                break
            frames.append(frame)
        cap.release()
        if not frames:
            raise ValueError("could not read the clip")
        return frames

    @torch.no_grad()
    def prepare(avatar_id, source):
        frames = read_source(source)
        tmp_dir = os.path.join("/tmp", f"muse_{avatar_id}")
        os.makedirs(tmp_dir, exist_ok=True)
        paths = []
        for i, frame in enumerate(frames):
            path = os.path.join(tmp_dir, f"{i:08d}.png")
            cv2.imwrite(path, frame)
            paths.append(path)
        coords, frames = get_landmark_and_bbox(paths, 0)
        placeholder = (0.0, 0.0, 0.0, 0.0)
        kept_frames, kept_coords, latents = [], [], []
        for bbox, frame in zip(coords, frames):
            if tuple(bbox) == placeholder:
                continue
            x1, y1, x2, y2 = bbox
            y2 = min(y2 + EXTRA_MARGIN, frame.shape[0])
            crop = cv2.resize(frame[y1:y2, x1:x2], (256, 256), interpolation=cv2.INTER_LANCZOS4)
            latents.append(vae.get_latents_for_unet(crop))
            kept_frames.append(frame)
            kept_coords.append([x1, y1, x2, y2])
        if not latents:
            raise ValueError("no face found: use a clear, front-facing photo")
        # Ping-pong loop so a clip never jumps back to its first frame.
        frames = kept_frames + kept_frames[::-1]
        coords = kept_coords + kept_coords[::-1]
        latents = latents + latents[::-1]
        masks, boxes = [], []
        for frame, bbox in zip(frames, coords):
            mask, box = get_image_prepare_material(frame, bbox, fp=parser, mode="jaw")
            masks.append(mask)
            boxes.append(box)
        avatars[avatar_id] = {"frames": frames, "coords": coords, "latents": latents, "masks": masks, "boxes": boxes}
        subprocess.run(["rm", "-rf", tmp_dir])
        return len(frames)

    @torch.no_grad()
    def speak(avatar_id, audio, out):
        avatar = avatars.get(avatar_id)
        if avatar is None:
            raise KeyError("avatar not prepared")
        features, length = audio_processor.get_audio_feature(audio, weight_dtype=dtype)
        chunks = audio_processor.get_whisper_chunk(
            features, device, dtype, whisper, length, fps=FPS,
            audio_padding_length_left=2, audio_padding_length_right=2,
        )
        height, width = avatar["frames"][0].shape[:2]
        # Frames go straight into ffmpeg (no PNGs on disk), muxed with the speech.
        encoder = subprocess.Popen(
            [
                "ffmpeg", "-y", "-v", "error",
                "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{width}x{height}", "-r", str(FPS), "-i", "-",
                "-i", audio,
                "-map", "0:v:0", "-map", "1:a:0",
                "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2",  # libx264 yuv420p needs even sizes
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", out,
            ],
            stdin=subprocess.PIPE,
        )
        count = len(avatar["frames"])
        index = 0
        for whisper_batch, latent_batch in datagen(chunks, avatar["latents"], BATCH):
            audio_batch = pe(whisper_batch.to(device))
            latent_batch = latent_batch.to(device=device, dtype=dtype)
            pred = unet.model(latent_batch, timesteps, encoder_hidden_states=audio_batch).sample
            for face in vae.decode_latents(pred.to(device=device, dtype=vae.vae.dtype)):
                i = index % count
                x1, y1, x2, y2 = avatar["coords"][i]
                frame = avatar["frames"][i].copy()
                try:
                    face = cv2.resize(face.astype(np.uint8), (x2 - x1, y2 - y1))
                    frame = get_image_blending(frame, face, [x1, y1, x2, y2], avatar["masks"][i], avatar["boxes"][i])
                except Exception:
                    pass  # keep the plain frame rather than drop one and lose sync
                encoder.stdin.write(frame.tobytes())
                index += 1
        encoder.stdin.close()
        if encoder.wait() != 0 or not os.path.isfile(out):
            raise RuntimeError("ffmpeg could not write the video")
        return index

    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        try:
            request = json.loads(raw)
        except Exception:
            reply({"ok": False, "error": "invalid json"})
            continue
        req_id = request.get("id")
        began = time.time()
        try:
            if request.get("op") == "prepare":
                frames = prepare(str(request["avatar_id"]), str(request["source"]))
            elif request.get("op") == "speak":
                frames = speak(str(request["avatar_id"]), str(request["audio"]), str(request["out"]))
            else:
                raise ValueError("op must be prepare or speak")
            reply({"id": req_id, "ok": True, "frames": frames, "seconds": round(time.time() - began, 2)})
        except Exception as error:
            traceback.print_exc()
            reply({"id": req_id, "ok": False, "error": f"{type(error).__name__}: {str(error)[:300]}"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
