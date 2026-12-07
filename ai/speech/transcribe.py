"""Transcribe microphone utterances locally in a long-running Whisper worker."""
import base64
import io
import json
import math
from pathlib import Path
import sys
import wave
from functools import lru_cache

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt
import torch
from transformers import WhisperFeatureExtractor, WhisperForConditionalGeneration, WhisperTokenizerFast

speech_paths = {'en': Path(sys.argv[1]), 'ar': Path(sys.argv[-1])}
torch.set_num_threads(4)
highpass = butter(2, 85, btype='highpass', fs=16000, output='sos')


@lru_cache(maxsize=2)
def recognizer(path):
    features = WhisperFeatureExtractor.from_pretrained(path, local_files_only=True)
    tokenizer = WhisperTokenizerFast.from_pretrained(path, local_files_only=True)
    model = WhisperForConditionalGeneration.from_pretrained(path, local_files_only=True).eval()
    return features, tokenizer, model


def transcribe(audio, language):
    with wave.open(io.BytesIO(audio)) as recording:
        if recording.getnchannels() != 1 or recording.getsampwidth() != 2:
            raise ValueError('Expected mono 16-bit PCM')
        rate = recording.getframerate()
        if not 8000 <= rate <= 96000 or recording.getnframes() > 12 * rate:
            raise ValueError('Invalid audio length')
        samples = np.frombuffer(recording.readframes(recording.getnframes()), '<i2').astype('float32') / 32768

    factor = math.gcd(rate, 16000)
    samples = resample_poly(samples, 16000 // factor, rate // factor)
    samples = sosfilt(highpass, samples).astype('float32')
    peak = np.max(np.abs(samples), initial=0)
    if peak:
        samples *= min(12, .85 / peak)
    features, tokenizer, model = recognizer(speech_paths[language])
    inputs = features(samples, sampling_rate=16000, return_attention_mask=True, return_tensors='pt')
    with torch.inference_mode():
        output = model.generate(**inputs, language=language, task='transcribe', max_new_tokens=48,
                                no_repeat_ngram_size=3)
    return tokenizer.decode(output[0], skip_special_tokens=True).strip()


for line in sys.stdin:
    try:
        request = json.loads(line)
        audio = base64.b64decode(request['audio'], validate=True)
        answer = {'text': transcribe(audio, request['language'])}
    except (ValueError, wave.Error, RuntimeError):
        answer = {'error': 'Transcription failed'}
    print(json.dumps(answer), flush=True)
