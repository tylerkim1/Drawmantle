#!/usr/bin/env python3
"""FastAPI wrapper around the SketchCLIP inference worker for Hugging Face Spaces.

The heavy model logic lives in ``sketchclip_worker.py`` (shared with the local
Next.js dev worker). Here we load it once at startup and expose a single
``POST /score`` endpoint that the deployed Next.js ``/api/score`` route proxies
to. Server-to-server only, so no CORS is configured; a shared secret guards the
public URL from casual abuse.
"""

from __future__ import annotations

import os
from typing import List, Optional

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from sketchclip_worker import Inference

SHARED_SECRET = os.environ.get("SCORE_SHARED_SECRET")

app = FastAPI(title="Drawmantle SketchCLIP", version="1.0.0")

# Load the checkpoint once when the Space boots. The first request after a cold
# start still waits on this, but with steady traffic the process stays warm.
inference = Inference()


class ScoreRequest(BaseModel):
    image: str
    candidates: List[str]
    target: str


@app.get("/")
def health() -> dict:
    return {"status": "ok", "model": "Hmrishav/SketchCLIP"}


@app.post("/score")
def score(req: ScoreRequest, x_score_secret: Optional[str] = Header(default=None)) -> dict:
    if SHARED_SECRET and x_score_secret != SHARED_SECRET:
        raise HTTPException(status_code=401, detail="unauthorized")
    try:
        return inference.score(req.image, req.candidates, req.target)
    except ValueError as error:
        # Client mistakes (empty canvas, bad image, bad candidates) map to 422.
        raise HTTPException(status_code=422, detail=str(error))
    except Exception as error:  # noqa: BLE001 - surface a clean 500 to the caller
        raise HTTPException(status_code=500, detail=str(error))
