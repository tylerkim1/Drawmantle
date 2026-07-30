#!/usr/bin/env python3
"""Keep only the OpenAI CLIP token embedding required by SketchCLIP."""

from pathlib import Path

import torch


ROOT = Path(__file__).resolve().parents[1]
source_path = ROOT / ".models" / "ViT-B-16.pt"
target_path = ROOT / ".models" / "clip-token-embedding.pt"

source = torch.jit.load(str(source_path), map_location="cpu").eval()
embedding = source.state_dict()["token_embedding.weight"].half().clone()
if tuple(embedding.shape) != (49408, 512):
    raise RuntimeError(f"unexpected CLIP token embedding shape: {tuple(embedding.shape)}")

torch.save(embedding, target_path)
print(f"saved {target_path.relative_to(ROOT)} ({target_path.stat().st_size / 1024 / 1024:.1f} MB)")
