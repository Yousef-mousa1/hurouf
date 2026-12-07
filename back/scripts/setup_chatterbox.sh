#!/usr/bin/env bash
# One-time setup for the local Chatterbox voice (npm run voice:setup).
# Makes .chatterbox/venv with Python 3.11 and installs Chatterbox Multilingual (MIT).
# Intel Macs only have PyTorch up to 2.2.2, so they get a pinned, tested set.
set -euo pipefail
cd "$(dirname "$0")/../.."

UV="$(command -v uv || true)"
[ -z "$UV" ] && [ -x "$HOME/.local/bin/uv" ] && UV="$HOME/.local/bin/uv"
if [ -z "$UV" ]; then
  echo "uv is needed: https://docs.astral.sh/uv/getting-started/installation/" >&2
  exit 1
fi

VENV=.chatterbox/venv
mkdir -p .chatterbox
[ -x "$VENV/bin/python" ] || "$UV" venv --python 3.11 "$VENV"
export VIRTUAL_ENV="$PWD/$VENV"

if [ "$(uname -s)" = "Darwin" ] && [ "$(uname -m)" = "x86_64" ]; then
  TORCH="torch==2.2.2 torchaudio==2.2.2"
else
  TORCH="torch==2.6.0 torchaudio==2.6.0"
fi

echo "Installing PyTorch ($TORCH) and Chatterbox dependencies..."
"$UV" pip install $TORCH "numpy<2" "librosa==0.11.0" s3tokenizer "transformers==4.46.3" \
  "diffusers==0.29.0" "resemble-perth>=1.0.0" "conformer==0.3.2" "safetensors==0.5.3" \
  spacy-pkuseg "pykakasi==2.3.0" pyloudnorm omegaconf huggingface_hub \
  "numba==0.60.0" "llvmlite==0.43.0" "setuptools<81"
# Chatterbox itself without its own torch/transformers pins (they have no Intel Mac build).
"$UV" pip install --no-deps "chatterbox-tts==0.1.7"

"$VENV/bin/python" -c "from chatterbox.mtl_tts import ChatterboxMultilingualTTS; print('Chatterbox installed')"
echo "Done. Run: npm run dev  (the model, about 3 GB, downloads on the first sentence)"
