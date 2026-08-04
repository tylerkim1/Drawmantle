# Deploying Drawmantle (free tier)

Drawmantle has two parts with very different needs:

- **Next.js app** (UI + the light `/api/guess` route) → deploys anywhere. We use
  **Vercel Hobby (free)**.
- **SketchCLIP scoring** (`/api/score`) → runs a PyTorch + CLIP model.
  Serverless free tiers can't do this, so it lives on a **Hugging Face ZeroGPU
  Space** (HF's only free Space hardware; the Docker SDK and CPU/GPU hardware are
  paid). The model loads on CPU and moves onto a borrowed GPU slice per request
  via `@spaces.GPU`.

At runtime the Vercel `/api/score` route calls the Space's REST API (see
[`lib/vision-score.ts`](lib/vision-score.ts)). Locally, with no `SKETCHCLIP_ENDPOINT`
set, it falls back to spawning the local Python worker — so `npm run dev` still
works after `npm run setup:model`.

Capacity: ~1,000 visitors/day is a handful of CPU inferences per minute — well
within the free tiers. With steady traffic the Space stays warm; only the first
request after an idle period pays the ~1–2 min download + model-load cost.

---

## 1. Deploy the SketchCLIP Space (Hugging Face, free)

The Space is the self-contained [`space/`](space/) folder: a Gradio app
([`space/app.py`](space/app.py)) that reuses the model worker
([`space/sketchclip_worker.py`](space/sketchclip_worker.py), a copy of
`scripts/sketchclip_worker.py`) and downloads the weights on boot
([`space/provision_models.py`](space/provision_models.py)).

1. Create a Space at <https://huggingface.co/new-space>:
   - **SDK:** **Gradio** → **Blank** template
   - **Hardware:** **ZeroGPU** (the free option)
   - **Public**
2. **Settings → Variables and secrets → New secret**:
   - `SCORE_SHARED_SECRET` = a long random string (e.g. `openssl rand -hex 24`).
     Keep this value — you reuse it in step 2.
3. Upload the five files from [`space/`](space/) into the Space's **Files** tab
   (drag-and-drop in the web UI is easiest — all are small text files, no Git LFS
   needed): `README.md`, `requirements.txt`, `app.py`, `provision_models.py`,
   `sketchclip_worker.py`.
   - Or via git:
     ```bash
     git clone https://huggingface.co/spaces/<user>/<space-name>
     cp space/* <space-name>/ && cd <space-name>
     git add -A && git commit -m "SketchCLIP inference" && git push
     ```
     (git push asks for your HF username + a write **Access Token** from
     <https://huggingface.co/settings/tokens>.)
4. The Space builds (installs torch, downloads weights — a few minutes). When it
   shows **Running**, test:
   ```bash
   curl https://<user>-<space-name>.hf.space/
   ```
   The Gradio page loads. Note the base URL `https://<user>-<space-name>.hf.space`
   for step 2.

## 2. Deploy the app (Vercel, free)

1. Push your repo to GitHub, then import it at <https://vercel.com/new>. Vercel
   auto-detects Next.js.
2. **Project → Settings → Environment Variables** (see `.env.example`):
   - `SKETCHCLIP_ENDPOINT` = `https://<user>-<space-name>.hf.space` (no trailing slash)
   - `SKETCHCLIP_SECRET` = the same value as the Space's `SCORE_SHARED_SECRET`
   - `HF_TOKEN` = a Hugging Face access token (read scope). Optional but strongly
     recommended: ZeroGPU puts anonymous calls at the back of the queue and gives
     up with "No GPU was available after 60s", while an authenticated call is
     served with that account's priority.
3. Deploy. `/api/score` now calls the Space.

## 3. Site address

Vercel gives you a free URL automatically: `https://<project>.vercel.app`. That
*is* your live site — no extra setup. For a custom domain (paid to buy), add it
in **Vercel → Settings → Domains**.

---

## Notes & limits

- **Cold starts:** a free Space sleeps after ~48 h idle and re-downloads weights
  on wake (~1–2 min). With ~1,000/day it won't sleep; the client "scoring…"
  state absorbs the rare cold start.
- **ZeroGPU quota:** free ZeroGPU has a daily GPU-seconds limit. Each score is a
  short GPU call, so ~1,000/day should fit, but if you hit the cap, upgrading the
  Space owner to HF PRO raises it — or switch the Space to paid CPU hardware
  (the `@spaces.GPU` decorator degrades gracefully to CPU there).
- **Secret:** scoring is server-to-server (Vercel → Space), so the secret never
  reaches the browser.
- **If you outgrow free:** the same `space/` code runs on HF paid CPU/GPU with no
  change; or containerize the worker for Fly.io / Cloud Run and just repoint
  `SKETCHCLIP_ENDPOINT`.
