# Deploying Drawmantle (free tier)

Drawmantle has two parts with very different needs:

- **Next.js app** (UI + the light `/api/guess` route) → deploys anywhere. We use
  **Vercel Hobby (free)**.
- **SketchCLIP scoring** (`/api/score`) → runs a PyTorch + CLIP model in a
  long-lived Python process with a few GB of RAM. Serverless free tiers can't do
  this, so it lives on a **Hugging Face Space (free CPU: 2 vCPU / 16 GB RAM)**.

At runtime the Vercel `/api/score` route proxies to the Space over HTTP (see
[`lib/vision-score.ts`](lib/vision-score.ts)). Locally, with no `SKETCHCLIP_ENDPOINT`
set, it falls back to spawning the local Python worker — so `npm run dev` still
works after `npm run setup:model`.

Capacity: ~1,000 visitors/day is a handful of CPU inferences per minute — well
within the free tiers. With steady traffic the Space stays warm; only the first
request after an idle period pays the ~20–40 s cold-start model load.

---

## 1. Deploy the SketchCLIP Space (Hugging Face)

The Space is built from the root [`Dockerfile`](Dockerfile), which reuses
`scripts/sketchclip_worker.py` and serves it via [`space/app.py`](space/app.py).
The model weights are downloaded and verified at build time by
[`space/provision_models.py`](space/provision_models.py) and baked into the image.

1. Create a Space at <https://huggingface.co/new-space>:
   - **SDK:** Docker → *Blank*
   - **Hardware:** CPU basic (free)
2. In **Settings → Variables and secrets**, add a secret:
   - `SCORE_SHARED_SECRET` = a long random string (e.g. `openssl rand -hex 24`)
3. Push this repo to the Space (the Space needs the root `Dockerfile`,
   `scripts/`, and `space/`):
   ```bash
   git remote add space https://huggingface.co/spaces/<user>/<space-name>
   git push space main
   ```
   The first build downloads torch + weights (a few minutes). When it finishes,
   the Space serves at `https://<user>-<space-name>.hf.space`.
4. Verify:
   ```bash
   curl https://<user>-<space-name>.hf.space/
   # -> {"status":"ok","model":"Hmrishav/SketchCLIP"}
   ```

## 2. Deploy the app (Vercel)

1. Import the GitHub repo at <https://vercel.com/new>. Vercel auto-detects
   Next.js; the root `Dockerfile` is ignored.
2. In **Project → Settings → Environment Variables**, add (see `.env.example`):
   - `SKETCHCLIP_ENDPOINT` = `https://<user>-<space-name>.hf.space`
   - `SKETCHCLIP_SECRET` = the same value as the Space's `SCORE_SHARED_SECRET`
3. Deploy. The `/api/score` route now proxies scoring to the Space.

## 3. (Optional) Custom domain

Add a domain in Vercel → Settings → Domains. Free `*.vercel.app` works too.

---

## Notes & limits

- **Cold starts:** a free Space sleeps after ~48 h idle. With ~1,000/day it won't
  sleep; the client-side "scoring…" state absorbs the occasional cold start.
- **Secret:** scoring is server-to-server (Vercel → Space), so the secret never
  reaches the browser. Keep `SCORE_SHARED_SECRET` and `SKETCHCLIP_SECRET` equal.
- **If you outgrow free:** the same image runs on HF paid CPU/GPU, Fly.io, or
  Cloud Run with no code change — just point `SKETCHCLIP_ENDPOINT` elsewhere.
