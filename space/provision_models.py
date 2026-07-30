#!/usr/bin/env python3
"""Download and verify the SketchCLIP weights at Docker build time.

Mirrors scripts/setup-sketchclip.sh but with no bash/shasum/curl dependency so
it runs cleanly inside a slim Python image. Weights are baked into the image,
so the running Space never downloads anything and cold starts stay fast.
"""

from __future__ import annotations

import hashlib
import os
import sys
import urllib.request
from pathlib import Path

MODEL_DIR = Path(
    os.environ.get("DRAWMANTLE_MODEL_DIR", Path(__file__).resolve().parent / ".models")
)

SKETCHCLIP_URL = "https://huggingface.co/Hmrishav/SketchCLIP/resolve/main/SketchCLIP.pth"
SKETCHCLIP_SHA = "e9816fe280727b5f00b4d399647830bbf73f5064f6193e650f744fa183b00696"
CLIP_URL = "https://openaipublic.azureedge.net/clip/models/5806e77cd80f8b59890b7e101eabd078d9fb84e6937f9e85e4ecb61988df416f/ViT-B-16.pt"
CLIP_SHA = "5806e77cd80f8b59890b7e101eabd078d9fb84e6937f9e85e4ecb61988df416f"
BPE_URL = "https://raw.githubusercontent.com/openai/CLIP/main/clip/bpe_simple_vocab_16e6.txt.gz"
BPE_SHA = "924691ac288e54409236115652ad4aa250f48203de50a9e4722a6ecd48d6804a"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(url: str, target: Path, expected: str) -> None:
    if target.is_file() and sha256(target) == expected:
        print(f"verified {target.name}", flush=True)
        return
    partial = target.with_suffix(target.suffix + ".download")
    print(f"downloading {target.name} ...", flush=True)
    urllib.request.urlretrieve(url, partial)
    actual = sha256(partial)
    if actual != expected:
        partial.unlink(missing_ok=True)
        raise SystemExit(f"checksum mismatch for {target.name}: {actual} != {expected}")
    partial.replace(target)
    print(f"downloaded {target.name}", flush=True)


def extract_token_embedding(source: Path, target: Path) -> None:
    import torch

    model = torch.jit.load(str(source), map_location="cpu").eval()
    embedding = model.state_dict()["token_embedding.weight"].half().clone()
    if tuple(embedding.shape) != (49408, 512):
        raise SystemExit(f"unexpected CLIP token embedding shape: {tuple(embedding.shape)}")
    torch.save(embedding, target)
    size_mb = target.stat().st_size / 1024 / 1024
    print(f"saved {target.name} ({size_mb:.1f} MB)", flush=True)


def main() -> int:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)

    download(SKETCHCLIP_URL, MODEL_DIR / "SketchCLIP.pth", SKETCHCLIP_SHA)
    download(BPE_URL, MODEL_DIR / "bpe_simple_vocab_16e6.txt.gz", BPE_SHA)

    token_embedding = MODEL_DIR / "clip-token-embedding.pt"
    if not token_embedding.is_file():
        vit = MODEL_DIR / "ViT-B-16.pt"
        download(CLIP_URL, vit, CLIP_SHA)
        extract_token_embedding(vit, token_embedding)
        vit.unlink(missing_ok=True)

    print("SketchCLIP provisioning complete.", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
