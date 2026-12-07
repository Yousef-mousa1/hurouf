#!/usr/bin/env python3
"""
Warm Chatterbox Multilingual worker: the one voice of Hurouf.

It runs in its own virtual environment on Colab (chatterbox-tts pins its own torch and
transformers, which clash with the talking-head model), and avatar_server.py talks to it
over stdin/stdout with one JSON object per line:

  -> {"id": "a1", "text": "مرحبًا", "lang": "ar", "ref": "/path/voice.wav" | null, "out": "/tmp/x.wav"}
  <- {"id": "a1", "ok": true, "seconds": 1.8}
  <- {"id": "a1", "ok": false, "error": "..."}

"ref" is a short recording to copy (the child's or parent's voice, with consent); without
it the model's own default voice is used. Chatterbox is MIT-licensed.
"""

import json
import logging
import os
import platform
import sys
import time
import traceback

logging.basicConfig(stream=sys.stderr, level=logging.WARNING)


def reply(payload):
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    try:
        import torch
        import torchaudio as ta
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    except Exception as error:
        reply({"ready": False, "error": f"import failed: {error}"})
        traceback.print_exc()
        return 1

    wanted = os.environ.get("CHATTERBOX_DEVICE", "").strip()
    if wanted:
        devices = [wanted]
    elif torch.cuda.is_available():
        devices = ["cuda"]
    elif (
        platform.machine() == "arm64"  # Apple Silicon only; Intel Macs' AMD GPUs fail in Chatterbox
        and getattr(torch.backends, "mps", None)
        and torch.backends.mps.is_available()
    ):
        devices = ["mps", "cpu"]  # Apple Silicon; fall back to CPU if a layer is unsupported
    else:
        devices = ["cpu"]
    started = time.time()
    model = None
    device = devices[-1]
    last_error = None
    for device in devices:
        try:
            try:
                model = ChatterboxMultilingualTTS.from_pretrained(device=device, t3_model="v3")
            except Exception:
                model = ChatterboxMultilingualTTS.from_pretrained(device=device)
            break
        except Exception as error:
            last_error = error
            traceback.print_exc()
    if model is None:
        reply({"ready": False, "error": f"model load failed: {last_error}"})
        return 1
    reply({"ready": True, "device": device, "load_seconds": round(time.time() - started, 1)})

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
        text = str(request.get("text", "")).strip()
        out = str(request.get("out", "")).strip()
        if not text or not out:
            reply({"id": req_id, "ok": False, "error": "text and out are required"})
            continue
        lang = "ar" if str(request.get("lang", "ar")).startswith("ar") else "en"
        kwargs = {"language_id": lang}
        ref = request.get("ref")
        if ref and os.path.isfile(ref):
            kwargs["audio_prompt_path"] = ref
        began = time.time()
        try:
            wav = model.generate(text, **kwargs)
            ta.save(out, wav, model.sr)
            reply({"id": req_id, "ok": True, "seconds": round(time.time() - began, 2)})
        except Exception as error:
            traceback.print_exc()
            reply({"id": req_id, "ok": False, "error": str(error)[:300]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
