#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

PYTHON_COMMAND="${PYTHON_COMMAND:-python3}"
VENV_DIR=".venv-sketchclip"
MODEL_DIR=".models"

SKETCHCLIP_URL="https://huggingface.co/Hmrishav/SketchCLIP/resolve/main/SketchCLIP.pth"
SKETCHCLIP_SHA="e9816fe280727b5f00b4d399647830bbf73f5064f6193e650f744fa183b00696"
CLIP_URL="https://openaipublic.azureedge.net/clip/models/5806e77cd80f8b59890b7e101eabd078d9fb84e6937f9e85e4ecb61988df416f/ViT-B-16.pt"
CLIP_SHA="5806e77cd80f8b59890b7e101eabd078d9fb84e6937f9e85e4ecb61988df416f"
BPE_URL="https://raw.githubusercontent.com/openai/CLIP/main/clip/bpe_simple_vocab_16e6.txt.gz"
BPE_SHA="924691ac288e54409236115652ad4aa250f48203de50a9e4722a6ecd48d6804a"

sha256() {
  shasum -a 256 "$1" | awk '{print $1}'
}

download() {
  local url="$1"
  local target="$2"
  local expected="$3"

  if [[ -f "$target" ]] && [[ "$(sha256 "$target")" == "$expected" ]]; then
    echo "verified $target"
    return
  fi

  local partial="${target}.download"
  curl -L --fail --progress-bar -o "$partial" "$url"
  if [[ "$(sha256 "$partial")" != "$expected" ]]; then
    echo "checksum mismatch for $target" >&2
    return 1
  fi
  mv "$partial" "$target"
  echo "downloaded $target"
}

mkdir -p "$MODEL_DIR"

if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  "$PYTHON_COMMAND" -m venv "$VENV_DIR"
fi

"$VENV_DIR/bin/python" -m pip install --upgrade pip
"$VENV_DIR/bin/python" -m pip install -r requirements-sketchclip.txt

download "$SKETCHCLIP_URL" "$MODEL_DIR/SketchCLIP.pth" "$SKETCHCLIP_SHA"
download "$BPE_URL" "$MODEL_DIR/bpe_simple_vocab_16e6.txt.gz" "$BPE_SHA"

if [[ ! -f "$MODEL_DIR/clip-token-embedding.pt" ]]; then
  download "$CLIP_URL" "$MODEL_DIR/ViT-B-16.pt" "$CLIP_SHA"
  PYTHONDONTWRITEBYTECODE=1 "$VENV_DIR/bin/python" scripts/extract_clip_token_embedding.py
fi
if [[ -f "$MODEL_DIR/ViT-B-16.pt" ]] && [[ -f "$MODEL_DIR/clip-token-embedding.pt" ]]; then
  rm -f "$MODEL_DIR/ViT-B-16.pt"
fi

echo
echo "SketchCLIP setup complete. Run: npm run dev"
