#!/usr/bin/env python3
"""CPU-only Gradio Space exposing SketchCLIP scoring as an HTTP API.

ZeroGPU 쿼터가 바닥났을 때의 폴백. GPU 데코레이터 없이 모델을 CPU 에서 그대로
돌린다 — 요청당 수 초 느리지만 할당량 개념이 없다. API 형태는 GPU Space 와
완전히 같아서 Next.js 쪽은 엔드포인트 주소만 바꿔 부르면 된다.
"""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path

MODEL_DIR = Path(__file__).resolve().parent / ".models"
os.environ.setdefault("DRAWMANTLE_MODEL_DIR", str(MODEL_DIR))

import provision_models

provision_models.main()

import gradio as gr

from sketchclip_worker import Inference

SHARED_SECRET = os.environ.get("SCORE_SHARED_SECRET")

inference = Inference()
# 2 vCPU 에서 동시 추론은 서로를 느리게만 만든다 — 한 번에 하나씩.
_lock = threading.Lock()


def score(image: str, candidates_json: str, target: str, secret: str = "") -> dict:
    """Score a sketch. `candidates_json` is a JSON array of label strings."""
    if SHARED_SECRET and secret != SHARED_SECRET:
        return {"error": "unauthorized"}
    try:
        candidates = json.loads(candidates_json) if candidates_json else []
    except Exception:
        candidates = []
    try:
        with _lock:
            return inference.score(image, candidates, target)
    except Exception as error:  # noqa: BLE001
        return {"error": str(error)}


demo = gr.Interface(
    fn=score,
    inputs=[
        gr.Textbox(label="image (data URL)"),
        gr.Textbox(label="candidates (JSON array)"),
        gr.Textbox(label="target"),
        gr.Textbox(label="secret"),
    ],
    outputs=gr.JSON(label="result"),
    title="Drawmantle SketchCLIP (CPU)",
    api_name="score",
)

demo.launch()
