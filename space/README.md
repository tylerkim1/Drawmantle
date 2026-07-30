---
title: Drawmantle SketchCLIP
emoji: 🎨
colorFrom: indigo
colorTo: purple
sdk: gradio
sdk_version: 5.9.1
app_file: app.py
python_version: "3.11"
pinned: false
---

# Drawmantle SketchCLIP

Free-tier (CPU) inference API for the [Drawmantle](https://github.com/tylerkim1/Drawmantle)
sketch game. Wraps the ECCV 2024 SketchCLIP model and exposes a single endpoint,
`score`, called by the game's Next.js `/api/score` route.

**API:** `POST /gradio_api/call/score` with
`{"data": [image_data_url, candidates_json, target, secret]}`.

Set a `SCORE_SHARED_SECRET` secret in the Space settings to restrict access.
