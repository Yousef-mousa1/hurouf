"""Render the local comparison using official MuseTalk 1.5 weights and fixed portrait crops."""

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import cv2
from diffusers import AutoencoderKL, UNet2DConditionModel
import numpy as np
import torch
from transformers import WhisperModel

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('musetalk', type=Path, help='MuseTalk checkout with checkpoints under models/')
parser.add_argument('--max-frames', type=int, help='Limit each render for a smoke test')
parser.add_argument('--jobs', default='adam-ar,noura-ar,adam-en,noura-en')
parser.add_argument('--device', choices=['cpu', 'mps', 'cuda'], default='cpu')
parser.add_argument('--batch-size', type=int, default=1)
args = parser.parse_args()
sys.path.insert(0, str(args.musetalk.resolve()))

from musetalk.models.unet import PositionalEncoding
from musetalk.utils.audio_processor import AudioProcessor

assets = Path(__file__).resolve().parents[2] / 'front' / 'mentor' / 'assets'
models = args.musetalk / 'models'
ffmpeg = os.environ.get('FFMPEG')
if not ffmpeg:
    from imageio_ffmpeg import get_ffmpeg_exe
    ffmpeg = get_ffmpeg_exe()
fps = 25
width = height = 720
frame_size = width * height * 3
device = torch.device(args.device)
weight_dtype = torch.float32 if device.type == 'cpu' else torch.float16
torch.set_num_threads(6)
torch.manual_seed(0)
cv2.setNumThreads(1)

# The approved clips have the same portrait framing throughout the shot.
characters = {
    'adam': ('adam-s-smooth.mp4', (246, 137, 503, 402)),
    'noura': ('noura-s-final.mp4', (240, 132, 501, 402)),
}
recordings = {'ar': 'lesson-ar.mp3', 'en': 'musetalk-jessica.mp3'}


def load_audio_features(language, processor, whisper):
    recording = assets / recordings[language]
    pcm = subprocess.check_output([
        ffmpeg, '-v', 'error', '-i', str(recording), '-f', 'f32le', '-ar', '16000', '-ac', '1', '-',
    ])
    samples = np.frombuffer(pcm, dtype='<f4')
    mel = processor.feature_extractor(samples, return_tensors='pt', sampling_rate=16000).input_features
    return processor.get_whisper_chunk([mel], torch.device('cpu'), torch.float32, whisper, len(samples), fps=fps)


def render(character, language, features, vae, unet, position_encoding):
    started = time.perf_counter()
    source, (left, top, right, bottom) = characters[character]
    frame_count = min(len(features), args.max_frames) if args.max_frames else len(features)
    destination = assets / f'{character}-musetalk-{language}.mp4'
    if args.max_frames:
        destination = Path('/private/tmp') / destination.name
    temporary = destination.with_suffix('.tmp.mp4')
    portrait = cv2.imread(str(assets / f'{character}.webp'))
    portrait = cv2.resize(portrait, (width, height), interpolation=cv2.INTER_AREA)
    reference = cv2.resize(portrait[top:bottom, left:right], (256, 256), interpolation=cv2.INTER_LANCZOS4)
    rgb = cv2.cvtColor(reference, cv2.COLOR_BGR2RGB)
    image = torch.from_numpy(rgb).permute(2, 0, 1)[None].to(device, dtype=weight_dtype) / 127.5 - 1
    masked = image.clone()
    masked[:, :, 128:] = -1
    encoded = vae.encode(torch.cat((masked, image))).latent_dist.sample() * vae.config.scaling_factor
    latents = torch.cat((encoded[0:1], encoded[1:2]), dim=1)
    y, x = np.mgrid[top:bottom, left:right]
    ellipse = 1 - ((x - (left + right) / 2) / 112)**2 - ((y - 326) / 77)**2
    # Feather the skin edge while replacing the entire mouth with the model's output.
    mask = (np.clip(ellipse * 4, 0, 1) * np.clip((y - 253) / 27, 0, 1))[..., None]
    decoder = subprocess.Popen([
        ffmpeg, '-v', 'error', '-stream_loop', '-1', '-i', str(assets / source),
        '-vf', f'fps={fps}', '-frames:v', str(frame_count), '-pix_fmt', 'bgr24', '-f', 'rawvideo', '-',
    ], stdout=subprocess.PIPE)
    encoder = subprocess.Popen([
        ffmpeg, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24',
        '-s', f'{width}x{height}', '-r', str(fps), '-i', '-', '-i', str(assets / recordings[language]),
        '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17',
        '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart',
        *(['-t', str(frame_count / fps)] if args.max_frames else []), str(temporary),
    ], stdin=subprocess.PIPE)
    timestep = torch.zeros(1, dtype=torch.long, device=device)
    first_frame_seconds = None
    for start in range(0, frame_count, args.batch_size):
        batch = features[start:min(start + args.batch_size, frame_count)]
        conditioning = position_encoding(batch.to(device, dtype=weight_dtype))
        prediction = unet(latents.expand(len(batch), -1, -1, -1), timestep, encoder_hidden_states=conditioning).sample
        decoded = vae.decode(prediction / vae.config.scaling_factor).sample
        images = ((decoded.permute(0, 2, 3, 1) / 2 + .5).clamp(0, 1) * 255).round().byte().cpu().numpy()
        for number, rgb in enumerate(images, start=start + 1):
            frame = np.frombuffer(decoder.stdout.read(frame_size), np.uint8).reshape(height, width, 3).copy()
            mouth = cv2.resize(rgb[:, :, ::-1], (right-left, bottom-top))
            region = frame[top:bottom, left:right]
            region[:] = np.rint(region * (1-mask) + mouth * mask)
            encoder.stdin.write(frame.tobytes())
            if first_frame_seconds is None:
                first_frame_seconds = time.perf_counter() - started
                print(f'{character}-{language}: first frame {first_frame_seconds:.2f}s', flush=True)
            if number % 25 == 0:
                print(f'{character}-{language}: {number}/{frame_count}', flush=True)
    encoder.stdin.close()
    decoder_status = decoder.wait()
    encoder_status = encoder.wait()
    if decoder_status or encoder_status:
        raise RuntimeError(f'FFmpeg failed for {character} / {language}')
    temporary.replace(destination)
    print(json.dumps({
        'character': character, 'language': language, 'device': device.type, 'fps': fps,
        'frames': frame_count, 'first_frame_seconds': round(first_frame_seconds, 2),
        'total_seconds': round(time.perf_counter() - started, 2),
    }), flush=True)


with torch.inference_mode():
    started = time.perf_counter()
    vae = AutoencoderKL.from_pretrained(models / 'sd-vae', torch_dtype=weight_dtype).to(device).eval()
    unet_directory = models / 'musetalkV15'
    unet_config = UNet2DConditionModel.load_config(unet_directory / 'musetalk.json')
    # Map the official weights instead of allocating another 3.4 GB state dict.
    with torch.device('meta'):
        unet = UNet2DConditionModel.from_config(unet_config)
    weights = torch.load(str(unet_directory / 'unet.pth'), map_location='cpu', weights_only=True, mmap=True)
    unet.load_state_dict(weights, assign=True)
    del weights
    unet.to(device=device, dtype=weight_dtype).eval()
    position_encoding = PositionalEncoding().to(device=device, dtype=weight_dtype)
    processor = AudioProcessor(str(models / 'whisper'))
    whisper = WhisperModel.from_pretrained(models / 'whisper').eval()
    print(f'MuseTalk 1.5 / {device.type} / model loading {time.perf_counter() - started:.2f}s', flush=True)
    features = {}
    for job in args.jobs.split(','):
        character, language = job.split('-')
        if language not in features:
            started = time.perf_counter()
            features[language] = load_audio_features(language, processor, whisper)
            print(f'{language} / audio features {time.perf_counter()-started:.2f}s', flush=True)
        render(character, language, features[language], vae, unet, position_encoding)
