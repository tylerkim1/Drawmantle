---
title: Drawmantle SketchCLIP CPU
emoji: 🖥️
colorFrom: gray
colorTo: blue
sdk: gradio
sdk_version: 5.9.1
app_file: app.py
pinned: false
---

# Drawmantle SketchCLIP (CPU fallback)

ZeroGPU 할당량이 바닥났을 때를 위한 **CPU 전용** 채점 서버.
무료 CPU basic(2 vCPU)에서 요청당 5~15초 걸리지만 할당량이 없다.

메인 GPU Space 와 같은 API: `POST /gradio_api/call/score`,
`{"data": [image_data_url, candidates_json, target, secret]}`.

Vercel 환경변수 `SKETCHCLIP_CPU_ENDPOINT` 에 이 Space 의 URL 을 넣으면
GPU 실패 시 자동으로 여기로 넘어온다. `SCORE_SHARED_SECRET` 은 GPU Space 와
같은 값으로 설정한다.
