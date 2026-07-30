# Hugging Face Space (Docker SDK) for Drawmantle's SketchCLIP scoring service.
# Vercel ignores this file — it builds the Next.js app via its own detector.
# Build context is the repo root so we can share scripts/sketchclip_worker.py.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

# HF Spaces run containers as uid 1000; set that up so the model files are owned
# by the runtime user.
RUN useradd -m -u 1000 user

COPY space/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /tmp/requirements.txt

USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    DRAWMANTLE_MODEL_DIR=/home/user/app/.models
WORKDIR /home/user/app

# Shared inference code (the Inference class) plus the FastAPI wrapper.
COPY --chown=user:user scripts/sketchclip_worker.py .
COPY --chown=user:user space/provision_models.py space/app.py ./

# Bake the weights into the image so runtime cold starts never download.
RUN python provision_models.py

EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
