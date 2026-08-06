#!/usr/bin/env python3
"""ZeroGPU Gradio Space exposing SketchCLIP scoring as an HTTP API.

HF's only free Space hardware is ZeroGPU, which lends a GPU slice for the
duration of a ``@spaces.GPU`` call. The model is loaded on CPU at startup and
moved onto the GPU per request. The heavy model logic is reused verbatim from
``sketchclip_worker`` (a copy of scripts/sketchclip_worker.py).

We register one API endpoint, ``score``, which the deployed Next.js
``/api/score`` route calls via Gradio's REST API (POST /gradio_api/call/score).

Weights are downloaded on first boot by ``provision_models`` — ZeroGPU storage
is ephemeral, so this re-runs on restart.
"""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path

# The worker resolves its model directory from this env var at import time, so
# set it before importing either module.
MODEL_DIR = Path(__file__).resolve().parent / ".models"
os.environ.setdefault("DRAWMANTLE_MODEL_DIR", str(MODEL_DIR))

import provision_models

provision_models.main()

import spaces
import gradio as gr

from sketchclip_worker import Inference

SHARED_SECRET = os.environ.get("SCORE_SHARED_SECRET")

# Loaded on CPU (no CUDA in the main process — required for ZeroGPU forking).
inference = Inference()
_gpu_lock = threading.Lock()


# ZeroGPU 는 여기 적은 시간만큼을 무료 할당량에서 미리 예약한다. 실제 채점은 1~2초라
# 30초를 잡아두면 하루 몇십 번 만에 할당량이 바닥난다. 넉넉하되 짧게 잡는다.
@spaces.GPU(duration=15)
def _score_on_gpu(image: str, candidates: list, target: str) -> dict:
    with _gpu_lock:
        inference.model.to("cuda")
        try:
            return inference.score(image, candidates, target)
        finally:
            # Release GPU memory before the slice is reclaimed.
            inference.model.to("cpu")


def score(image: str, candidates_json: str, target: str, secret: str = "") -> dict:
    """Score a sketch. `candidates_json` is a JSON array of label strings."""
    if SHARED_SECRET and secret != SHARED_SECRET:
        return {"error": "unauthorized"}
    try:
        candidates = json.loads(candidates_json)
        if not isinstance(candidates, list):
            raise ValueError("candidates must be a JSON array")
        return _score_on_gpu(image, candidates, target)
    except Exception as error:  # noqa: BLE001 - return the message to the caller
        return {"error": str(error)}


with gr.Blocks() as demo:
    gr.Markdown(
        "# Drawmantle SketchCLIP\n"
        "Inference API for the Drawmantle game. "
        "POST to `/gradio_api/call/score` with "
        "`data: [image_data_url, candidates_json, target, secret]`."
    )
    image_in = gr.Textbox(label="image (PNG data URL)")
    candidates_in = gr.Textbox(label="candidates (JSON array)")
    target_in = gr.Textbox(label="target")
    secret_in = gr.Textbox(label="secret")
    result_out = gr.JSON(label="result")
    gr.Button("Score").click(
        score,
        inputs=[image_in, candidates_in, target_in, secret_in],
        outputs=result_out,
        api_name="score",
    )

if __name__ == "__main__":
    demo.launch(server_name="0.0.0.0", server_port=7860)
