#!/usr/bin/env python3
"""Gradio Space (free CPU) exposing SketchCLIP scoring as an HTTP API.

HF Spaces gate the Docker SDK behind a paid plan, so we host on the free Gradio
SDK instead. The heavy model logic is reused verbatim from ``sketchclip_worker``
(a copy of scripts/sketchclip_worker.py). We register one API endpoint,
``score``, which the deployed Next.js ``/api/score`` route calls via Gradio's
REST API (POST /gradio_api/call/score).

Weights are downloaded on first boot by ``provision_models`` — the free CPU
Space has ephemeral storage, so this re-runs on restart. With steady traffic the
Space stays warm and only cold starts pay the download + model-load cost.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

# The worker resolves its model directory from this env var at import time, so
# set it before importing either module.
MODEL_DIR = Path(__file__).resolve().parent / ".models"
os.environ.setdefault("DRAWMANTLE_MODEL_DIR", str(MODEL_DIR))

import provision_models

provision_models.main()

import gradio as gr

from sketchclip_worker import Inference

SHARED_SECRET = os.environ.get("SCORE_SHARED_SECRET")

inference = Inference()


def score(image: str, candidates_json: str, target: str, secret: str = "") -> dict:
    """Score a sketch. `candidates_json` is a JSON array of label strings."""
    if SHARED_SECRET and secret != SHARED_SECRET:
        return {"error": "unauthorized"}
    try:
        candidates = json.loads(candidates_json)
        if not isinstance(candidates, list):
            raise ValueError("candidates must be a JSON array")
        return inference.score(image, candidates, target)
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
