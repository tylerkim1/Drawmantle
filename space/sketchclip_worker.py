#!/usr/bin/env python3
"""Persistent SketchCLIP inference worker for the Next.js score route.

The published SketchCLIP checkpoint is a PyTorch state dict rather than a
Transformers checkpoint. This file reconstructs the inference-only ECCV 2024
architecture: CLIP ViT-B/16 plus deep visual/text prompts, an image-conditioned
meta prompt, and the three-level sketch-abstraction codebook.

Protocol: one JSON object per stdin line, one JSON object per stdout line.
Diagnostics are written to stderr so stdout stays machine-readable.
"""

from __future__ import annotations

import base64
import gzip
import html
import io
import json
import math
import os
import re as stdlib_re
import sys
import traceback
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import ftfy
import numpy as np
import regex
import torch
import torch.nn.functional as F
from PIL import Image
from torch import Tensor, nn


ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = Path(os.environ.get("DRAWMANTLE_MODEL_DIR", ROOT / ".models"))
CHECKPOINT_PATH = MODEL_DIR / "SketchCLIP.pth"
TOKEN_EMBEDDING_PATH = MODEL_DIR / "clip-token-embedding.pt"
BPE_PATH = MODEL_DIR / "bpe_simple_vocab_16e6.txt.gz"

IMAGE_SIZE = 224
CONTEXT_LENGTH = 77
N_CONTEXT = 5
EMBED_DIM = 512
VISION_WIDTH = 768
PROMPT_DEPTH = 9
MAX_IMAGE_BYTES = 1_000_000

CLIP_MEAN = np.asarray((0.48145466, 0.4578275, 0.40821073), dtype=np.float32)
CLIP_STD = np.asarray((0.26862954, 0.26130258, 0.27577711), dtype=np.float32)


def log(message: str) -> None:
    print(f"[sketchclip] {message}", file=sys.stderr, flush=True)


# Tokenizer adapted from OpenAI CLIP's MIT-licensed simple_tokenizer.py.
@lru_cache()
def bytes_to_unicode() -> Dict[int, str]:
    values = (
        list(range(ord("!"), ord("~") + 1))
        + list(range(ord("¡"), ord("¬") + 1))
        + list(range(ord("®"), ord("ÿ") + 1))
    )
    chars = values[:]
    extra = 0
    for value in range(256):
        if value not in values:
            values.append(value)
            chars.append(256 + extra)
            extra += 1
    return dict(zip(values, (chr(value) for value in chars)))


def get_pairs(word: Tuple[str, ...]) -> set:
    return set(zip(word, word[1:]))


class SimpleTokenizer:
    def __init__(self, bpe_path: Path):
        byte_encoder = bytes_to_unicode()
        self.byte_encoder = byte_encoder
        merges = gzip.open(bpe_path).read().decode("utf-8").split("\n")
        merges = [tuple(merge.split()) for merge in merges[1 : 49152 - 256 - 2 + 1]]
        vocab = list(byte_encoder.values())
        vocab += [value + "</w>" for value in vocab]
        vocab += ["".join(merge) for merge in merges]
        vocab += ["<|startoftext|>", "<|endoftext|>"]
        self.encoder = dict(zip(vocab, range(len(vocab))))
        self.bpe_ranks = dict(zip(merges, range(len(merges))))
        self.cache = {
            "<|startoftext|>": "<|startoftext|>",
            "<|endoftext|>": "<|endoftext|>",
        }
        self.pattern = regex.compile(
            r"""<\|startoftext\|>|<\|endoftext\|>|'s|'t|'re|'ve|'m|'ll|'d|"""
            r"""[\p{L}]+|[\p{N}]|[^\s\p{L}\p{N}]+""",
            regex.IGNORECASE,
        )

    def bpe(self, token: str) -> str:
        if token in self.cache:
            return self.cache[token]
        word = tuple(token[:-1]) + (token[-1] + "</w>",)
        pairs = get_pairs(word)
        if not pairs:
            return token + "</w>"

        while True:
            bigram = min(pairs, key=lambda pair: self.bpe_ranks.get(pair, float("inf")))
            if bigram not in self.bpe_ranks:
                break
            first, second = bigram
            merged: List[str] = []
            index = 0
            while index < len(word):
                try:
                    match = word.index(first, index)
                    merged.extend(word[index:match])
                    index = match
                except ValueError:
                    merged.extend(word[index:])
                    break
                if word[index] == first and index < len(word) - 1 and word[index + 1] == second:
                    merged.append(first + second)
                    index += 2
                else:
                    merged.append(word[index])
                    index += 1
            word = tuple(merged)
            if len(word) == 1:
                break
            pairs = get_pairs(word)
        result = " ".join(word)
        self.cache[token] = result
        return result

    def encode(self, text: str) -> List[int]:
        clean = ftfy.fix_text(text)
        clean = html.unescape(html.unescape(clean))
        clean = regex.sub(r"\s+", " ", clean).strip().lower()
        tokens: List[int] = []
        for token in regex.findall(self.pattern, clean):
            encoded = "".join(self.byte_encoder[value] for value in token.encode("utf-8"))
            tokens.extend(self.encoder[piece] for piece in self.bpe(encoded).split(" "))
        return tokens

    def tokenize(self, texts: Sequence[str]) -> Tensor:
        start = self.encoder["<|startoftext|>"]
        end = self.encoder["<|endoftext|>"]
        result = torch.zeros(len(texts), CONTEXT_LENGTH, dtype=torch.long)
        for row, text in enumerate(texts):
            tokens = [start] + self.encode(text) + [end]
            if len(tokens) > CONTEXT_LENGTH:
                tokens = tokens[:CONTEXT_LENGTH]
                tokens[-1] = end
            result[row, : len(tokens)] = torch.tensor(tokens)
        return result


class LayerNorm(nn.LayerNorm):
    def forward(self, value: Tensor) -> Tensor:
        original_dtype = value.dtype
        return super().forward(value.float()).to(original_dtype)


class QuickGELU(nn.Module):
    def forward(self, value: Tensor) -> Tensor:
        return value * torch.sigmoid(1.702 * value)


class ResidualAttentionBlock(nn.Module):
    def __init__(self, width: int, heads: int, attention_mask: Optional[Tensor] = None):
        super().__init__()
        self.attn = nn.MultiheadAttention(width, heads)
        self.ln_1 = LayerNorm(width)
        self.mlp = nn.Sequential(
            OrderedDict(
                (
                    ("c_fc", nn.Linear(width, width * 4)),
                    ("gelu", QuickGELU()),
                    ("c_proj", nn.Linear(width * 4, width)),
                )
            )
        )
        self.ln_2 = LayerNorm(width)
        self.attention_mask = attention_mask

    def attention(self, value: Tensor) -> Tensor:
        mask = None
        if self.attention_mask is not None:
            mask = self.attention_mask.to(device=value.device, dtype=value.dtype)
        return self.attn(value, value, value, need_weights=False, attn_mask=mask)[0]

    def forward(self, value: Tensor) -> Tensor:
        value = value + self.attention(self.ln_1(value))
        value = value + self.mlp(self.ln_2(value))
        return value


class VisionEncoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.class_embedding = nn.Parameter(torch.empty(VISION_WIDTH))
        self.positional_embedding = nn.Parameter(torch.empty(197, VISION_WIDTH))
        self.proj = nn.Parameter(torch.empty(VISION_WIDTH, EMBED_DIM))
        self.conv1 = nn.Conv2d(3, VISION_WIDTH, kernel_size=16, stride=16, bias=False)
        self.ln_pre = LayerNorm(VISION_WIDTH)
        self.transformer = nn.Module()
        self.transformer.resblocks = nn.ModuleList(
            [ResidualAttentionBlock(VISION_WIDTH, 12) for _ in range(12)]
        )
        self.ln_post = LayerNorm(VISION_WIDTH)

    def forward(self, image: Tensor, visual_prompts: Sequence[Tensor]) -> Tensor:
        value = self.conv1(image)
        value = value.reshape(value.shape[0], value.shape[1], -1).permute(0, 2, 1)
        cls = self.class_embedding + torch.zeros(
            value.shape[0], 1, value.shape[-1], dtype=value.dtype, device=value.device
        )
        value = torch.cat((cls, value), dim=1)
        value = self.ln_pre(value + self.positional_embedding)
        value = value.permute(1, 0, 2)

        # The checkpoint stores eight independent 768-d visual prompts. They
        # are injected into the first eight blocks, replacing the previous
        # block's prompt tokens, as described by the paper's deep VPT setup.
        for depth, block in enumerate(self.transformer.resblocks):
            if depth < len(visual_prompts):
                prompt = visual_prompts[depth].to(value.dtype)
                prompt = prompt.unsqueeze(1).expand(-1, value.shape[1], -1)
                if depth == 0:
                    value = torch.cat((value, prompt), dim=0)
                else:
                    value = torch.cat((value[:-N_CONTEXT], prompt), dim=0)
            value = block(value)

        value = value.permute(1, 0, 2)
        value = self.ln_post(value[:, 0, :])
        return value @ self.proj


def causal_attention_mask() -> Tensor:
    mask = torch.empty(CONTEXT_LENGTH, CONTEXT_LENGTH)
    mask.fill_(float("-inf"))
    return mask.triu_(1)


class TextEncoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.positional_embedding = nn.Parameter(torch.empty(CONTEXT_LENGTH, EMBED_DIM))
        self.text_projection = nn.Parameter(torch.empty(EMBED_DIM, EMBED_DIM))
        self.transformer = nn.Module()
        mask = causal_attention_mask()
        self.transformer.resblocks = nn.ModuleList(
            [ResidualAttentionBlock(EMBED_DIM, 8, mask) for _ in range(12)]
        )
        self.ln_final = LayerNorm(EMBED_DIM)

    def forward(
        self,
        prompts: Tensor,
        tokenized_prompts: Tensor,
        deep_prompts: Sequence[Tensor],
    ) -> Tensor:
        value = prompts + self.positional_embedding
        value = value.permute(1, 0, 2)
        for depth, block in enumerate(self.transformer.resblocks):
            if depth > 0 and depth - 1 < len(deep_prompts):
                prompt = deep_prompts[depth - 1].to(value.dtype)
                if prompt.dim() == 2:
                    prompt = prompt.unsqueeze(1).expand(-1, value.shape[1], -1)
                else:
                    prompt = prompt.permute(1, 0, 2)
                value = torch.cat((value[:1], prompt, value[1 + N_CONTEXT :]), dim=0)
            value = block(value)
        value = self.ln_final(value.permute(1, 0, 2))
        eot = tokenized_prompts.argmax(dim=-1)
        return value[torch.arange(value.shape[0]), eot] @ self.text_projection


class TwoLayerMLP(nn.Module):
    def __init__(self, output_size: int):
        super().__init__()
        self.linear1 = nn.Linear(EMBED_DIM, 32)
        self.relu = nn.ReLU(inplace=True)
        self.linear2 = nn.Linear(32, output_size)

    def forward(self, value: Tensor) -> Tensor:
        return self.linear2(self.relu(self.linear1(value)))


class PromptLearner(nn.Module):
    def __init__(self):
        super().__init__()
        self.ctx = nn.Parameter(torch.empty(N_CONTEXT, EMBED_DIM))
        self.code_vectors = nn.Parameter(torch.empty(3, EMBED_DIM))
        self.meta_net = TwoLayerMLP(EMBED_DIM)
        self.set_classifier = TwoLayerMLP(3)
        self.visual_prompts = nn.ParameterList(
            [nn.Parameter(torch.empty(N_CONTEXT, VISION_WIDTH)) for _ in range(PROMPT_DEPTH - 1)]
        )
        self.compound_prompts_text = nn.ParameterList(
            [nn.Parameter(torch.empty(N_CONTEXT, EMBED_DIM)) for _ in range(PROMPT_DEPTH - 1)]
        )

    def conditioned_prompts(self, image_features: Tensor) -> Tuple[Tensor, List[Tensor], Tensor]:
        context_shift = self.meta_net(image_features)
        abstraction_weights = self.set_classifier(image_features).softmax(dim=-1)
        abstraction_shift = abstraction_weights @ self.code_vectors
        shift = context_shift + abstraction_shift
        shallow = self.ctx + shift[:, None, :]
        deep = [prompt + shift[:, None, :] for prompt in self.compound_prompts_text]
        return shallow, deep, abstraction_weights


class SketchCLIP(nn.Module):
    def __init__(self, token_embedding: Tensor):
        super().__init__()
        self.logit_scale = nn.Parameter(torch.ones(()) * math.log(1 / 0.07))
        self.prompt_learner = PromptLearner()
        self.image_encoder = VisionEncoder()
        self.text_encoder = TextEncoder()
        self.register_buffer("token_embedding", token_embedding.float(), persistent=False)

    def forward(self, image: Tensor, tokenized: Tensor) -> Tuple[Tensor, Tensor, Tensor]:
        image_features = self.image_encoder(image, self.prompt_learner.visual_prompts)
        shallow, deep, abstraction = self.prompt_learner.conditioned_prompts(image_features)

        # This worker scores one image at a time. Broadcast its learned
        # image-conditioned prompts over all requested candidate labels.
        shallow = shallow[0].unsqueeze(0).expand(tokenized.shape[0], -1, -1)
        deep_for_labels = [
            prompt[0].unsqueeze(0).expand(tokenized.shape[0], -1, -1) for prompt in deep
        ]

        base_embeddings = F.embedding(tokenized, self.token_embedding)
        prompts = torch.cat(
            (base_embeddings[:, :1], shallow, base_embeddings[:, 1 + N_CONTEXT :]),
            dim=1,
        )
        text_features = self.text_encoder(prompts, tokenized, deep_for_labels)

        image_features = F.normalize(image_features, dim=-1)
        text_features = F.normalize(text_features, dim=-1)
        similarities = image_features @ text_features.t()
        logits = self.logit_scale.exp().clamp(max=100) * similarities
        return logits[0], similarities[0], abstraction[0]


def load_token_embedding() -> Tensor:
    if not TOKEN_EMBEDDING_PATH.is_file():
        raise FileNotFoundError(
            f"{TOKEN_EMBEDDING_PATH} is missing; run `npm run setup:model` first"
        )
    value = torch.load(TOKEN_EMBEDDING_PATH, map_location="cpu", weights_only=True)
    if isinstance(value, dict):
        value = value["token_embedding.weight"]
    if tuple(value.shape) != (49408, EMBED_DIM):
        raise RuntimeError(f"unexpected token embedding shape: {tuple(value.shape)}")
    return value


def load_model() -> SketchCLIP:
    if not CHECKPOINT_PATH.is_file():
        raise FileNotFoundError(f"{CHECKPOINT_PATH} is missing; run `npm run setup:model` first")
    if not BPE_PATH.is_file():
        raise FileNotFoundError(f"{BPE_PATH} is missing; run `npm run setup:model` first")

    model = SketchCLIP(load_token_embedding())
    raw_state = torch.load(CHECKPOINT_PATH, map_location="cpu", weights_only=True)
    state = {
        key.removeprefix("module."): value
        for key, value in raw_state.items()
        if not key.startswith("module.decoder.")
        and not key.startswith("module.linear_output.")
        and key
        not in {
            "module.prompt_learner.token_prefix",
            "module.prompt_learner.token_suffix",
        }
    }
    missing, unexpected = model.load_state_dict(state, strict=False)
    allowed_missing = {"token_embedding"}
    actual_missing = [key for key in missing if key not in allowed_missing]
    if actual_missing or unexpected:
        raise RuntimeError(
            f"checkpoint mismatch; missing={actual_missing}, unexpected={list(unexpected)}"
        )
    return model.float().eval()


def decode_image(data_url: str) -> Image.Image:
    match = stdlib_re.fullmatch(r"data:image/png;base64,([A-Za-z0-9+/]+={0,2})", data_url)
    if not match:
        raise ValueError("image must be a base64 PNG data URL")
    payload = base64.b64decode(match.group(1), validate=True)
    if not payload or len(payload) > MAX_IMAGE_BYTES:
        raise ValueError("image is empty or too large")
    image = Image.open(io.BytesIO(payload))
    if image.format != "PNG":
        raise ValueError("image is not a PNG")
    return image.convert("RGB")


def center_sketch(image: Image.Image) -> Image.Image:
    """Crop visible ink with a small margin while preserving a square canvas."""
    gray = np.asarray(image.convert("L"))
    ys, xs = np.where(gray < 245)
    if len(xs) == 0:
        raise ValueError("image contains no visible ink")

    left, right = int(xs.min()), int(xs.max()) + 1
    top, bottom = int(ys.min()), int(ys.max()) + 1
    side = max(right - left, bottom - top)
    side = max(8, int(math.ceil(side * 1.2)))
    center_x = (left + right) / 2
    center_y = (top + bottom) / 2
    crop_left = int(math.floor(center_x - side / 2))
    crop_top = int(math.floor(center_y - side / 2))

    square = Image.new("RGB", (side, side), "white")
    source_left = max(0, crop_left)
    source_top = max(0, crop_top)
    source_right = min(image.width, crop_left + side)
    source_bottom = min(image.height, crop_top + side)
    patch = image.crop((source_left, source_top, source_right, source_bottom))
    square.paste(patch, (source_left - crop_left, source_top - crop_top))
    return square


def preprocess(image: Image.Image) -> Tensor:
    image = center_sketch(image)
    image = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.BICUBIC)
    pixels = np.asarray(image, dtype=np.float32) / 255.0
    pixels = (pixels - CLIP_MEAN) / CLIP_STD
    return torch.from_numpy(pixels).permute(2, 0, 1).unsqueeze(0)


class Inference:
    def __init__(self):
        log("loading 265MB SketchCLIP checkpoint")
        self.tokenizer = SimpleTokenizer(BPE_PATH)
        self.model = load_model()
        self.token_cache: Dict[Tuple[str, ...], Tensor] = {}
        log("model ready")

    def tokens_for(self, candidates: Sequence[str]) -> Tensor:
        key = tuple(candidates)
        cached = self.token_cache.get(key)
        if cached is not None:
            return cached
        prefix = " ".join(["X"] * N_CONTEXT)
        prompts = [f"{prefix} {label.replace('_', ' ')}." for label in candidates]
        tokens = self.tokenizer.tokenize(prompts)
        self.token_cache[key] = tokens
        return tokens

    @torch.inference_mode()
    def score(self, image_data: str, candidates: Sequence[str], target: str) -> dict:
        if not candidates or len(candidates) > 512:
            raise ValueError("candidates must contain between 1 and 512 labels")
        if target not in candidates:
            raise ValueError("target is not in candidates")
        if any(not isinstance(label, str) or not label.strip() for label in candidates):
            raise ValueError("candidate labels must be non-empty strings")

        # Place inputs on whatever device the model currently lives on (CPU for
        # local dev, CUDA when moved onto a ZeroGPU slice for a request).
        device = next(self.model.parameters()).device
        image = preprocess(decode_image(image_data)).to(device)
        tokens = self.tokens_for(candidates).to(device)
        logits, similarities, abstraction = self.model(image, tokens)
        probabilities = logits.softmax(dim=-1)
        target_index = candidates.index(target)
        target_probability = float(probabilities[target_index])
        target_similarity = float(similarities[target_index])
        order = torch.argsort(logits, descending=True)
        rank = int((order == target_index).nonzero(as_tuple=True)[0][0]) + 1

        if len(candidates) > 1:
            negative_logits = torch.cat((logits[:target_index], logits[target_index + 1 :]))
            mean_negative = torch.logsumexp(negative_logits, dim=0) - math.log(
                len(candidates) - 1
            )
            relative_logit = float(logits[target_index] - mean_negative)
        else:
            relative_logit = float(logits[target_index])

        # Relative-to-average-negative confidence remains comparable when the
        # answer list grows. The displayed game score is a monotonic view of
        # that model evidence; raw metrics are returned for future calibration.
        # CLIP's learned logit scale makes raw margins steep. A temperature of
        # two plus a one-logit offset keeps an average-negative match cold,
        # while clear rank-1 sketches still land in the hot band.
        calibrated_logit = (relative_logit - 1.0) / 2.0
        adjusted_confidence = 1 / (
            1 + math.exp(-max(-30, min(30, calibrated_logit)))
        )
        score = round(100 * adjusted_confidence)
        score = max(1, min(99, score))

        return {
            "score": score,
            "confidence": target_probability,
            "similarity": target_similarity,
            "relativeLogit": relative_logit,
            "modelRank": rank,
            "candidateCount": len(candidates),
            "abstraction": [float(value) for value in abstraction],
        }


def emit(value: dict) -> None:
    print(json.dumps(value, separators=(",", ":"), ensure_ascii=False), flush=True)


def main() -> int:
    try:
        inference = Inference()
    except Exception as error:
        log(f"startup failed: {error}")
        traceback.print_exc(file=sys.stderr)
        emit({"type": "fatal", "error": str(error)})
        return 1

    emit({"type": "ready", "model": "Hmrishav/SketchCLIP"})
    for line in sys.stdin:
        try:
            request = json.loads(line)
            request_id = request.get("id")
            result = inference.score(
                request["image"],
                request["candidates"],
                request["target"],
            )
            emit({"id": request_id, "ok": True, **result})
        except Exception as error:
            emit(
                {
                    "id": request.get("id") if isinstance(request, dict) else None,
                    "ok": False,
                    "error": str(error),
                }
            )
            log(f"request failed: {error}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
