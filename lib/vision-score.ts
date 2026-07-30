import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join } from 'node:path'

import { visionLabelsForRound } from '@/lib/rounds'

const MODEL_ID = 'Hmrishav/SketchCLIP'
const WORKER_PROTOCOL_VERSION = 2
const STARTUP_TIMEOUT_MS = 30_000
const INFERENCE_TIMEOUT_MS = 30_000

// When SKETCHCLIP_ENDPOINT is set (production on Vercel), scoring is proxied to
// a remote inference service (Hugging Face Space). Otherwise we spawn the local
// Python worker for development.
const REMOTE_ENDPOINT = process.env.SKETCHCLIP_ENDPOINT
const REMOTE_SECRET = process.env.SKETCHCLIP_SECRET
// Cold starts on a free Space can take up to ~40s to load torch + weights.
const REMOTE_TIMEOUT_MS = 60_000

type SketchClipResult = {
  score: number
  confidence: number
  similarity: number
  relativeLogit: number
  modelRank: number
  candidateCount: number
  abstraction: number[]
}

type WorkerResponse =
  | ({ id: number; ok: true } & SketchClipResult)
  | { id: number; ok: false; error: string }
  | { type: 'ready'; model: string }
  | { type: 'fatal'; error: string }

type PendingRequest = {
  resolve: (value: SketchClipResult) => void
  reject: (reason: Error) => void
  timeout: ReturnType<typeof setTimeout>
}

type SketchClipWorker = {
  child: ChildProcessWithoutNullStreams
  pending: Map<number, PendingRequest>
  request(image: string, candidates: string[], target: string): Promise<SketchClipResult>
}

const globalForSketchClip = globalThis as typeof globalThis & {
  drawmantleSketchClipWorker?: Promise<SketchClipWorker>
  drawmantleSketchClipWorkerVersion?: number
}

function startWorker(): Promise<SketchClipWorker> {
  const runner = join(process.cwd(), 'scripts', 'run-sketchclip-worker.sh')
  if (!existsSync(runner)) throw new Error('SketchCLIP worker runner is missing')

  return new Promise((resolve, reject) => {
    const child = spawn('bash', [runner], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PYTHONDONTWRITEBYTECODE: '1',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    const pending = new Map<number, PendingRequest>()
    let nextId = 1
    let settled = false

    const startupTimeout = setTimeout(() => {
      if (settled) return
      settled = true
      child.kill()
      reject(new Error('SketchCLIP worker startup timed out'))
    }, STARTUP_TIMEOUT_MS)

    const failPending = (error: Error) => {
      for (const request of pending.values()) {
        clearTimeout(request.timeout)
        request.reject(error)
      }
      pending.clear()
    }

    child.stderr.on('data', (chunk: Buffer) => {
      const message = chunk.toString().trim()
      if (message) console.error(message)
    })

    const lines = createInterface({ input: child.stdout })
    lines.on('line', (line) => {
      let message: WorkerResponse
      try {
        message = JSON.parse(line) as WorkerResponse
      } catch {
        console.error('invalid SketchCLIP worker output', line)
        return
      }

      if ('type' in message) {
        if (message.type === 'ready' && !settled) {
          settled = true
          clearTimeout(startupTimeout)

          const worker: SketchClipWorker = {
            child,
            pending,
            request(image, candidates, target) {
              const id = nextId++
              return new Promise<SketchClipResult>((requestResolve, requestReject) => {
                const timeout = setTimeout(() => {
                  pending.delete(id)
                  requestReject(new Error('SketchCLIP inference timed out'))
                }, INFERENCE_TIMEOUT_MS)
                pending.set(id, {
                  resolve: requestResolve,
                  reject: requestReject,
                  timeout,
                })
                child.stdin.write(`${JSON.stringify({ id, image, candidates, target })}\n`)
              })
            },
          }
          resolve(worker)
        } else if (message.type === 'fatal' && !settled) {
          settled = true
          clearTimeout(startupTimeout)
          reject(new Error(message.error))
        }
        return
      }

      const request = pending.get(message.id)
      if (!request) return
      pending.delete(message.id)
      clearTimeout(request.timeout)
      if (message.ok) {
        request.resolve({
          score: message.score,
          confidence: message.confidence,
          similarity: message.similarity,
          relativeLogit: message.relativeLogit,
          modelRank: message.modelRank,
          candidateCount: message.candidateCount,
          abstraction: message.abstraction,
        })
      } else {
        request.reject(new Error(message.error))
      }
    })

    child.once('error', (error) => {
      clearTimeout(startupTimeout)
      failPending(error)
      if (!settled) {
        settled = true
        reject(error)
      }
      delete globalForSketchClip.drawmantleSketchClipWorker
      delete globalForSketchClip.drawmantleSketchClipWorkerVersion
    })
    child.once('exit', (code, signal) => {
      clearTimeout(startupTimeout)
      const error = new Error(
        `SketchCLIP worker stopped (${signal ? `signal ${signal}` : `code ${code}`})`,
      )
      failPending(error)
      if (!settled) {
        settled = true
        reject(error)
      }
      delete globalForSketchClip.drawmantleSketchClipWorker
      delete globalForSketchClip.drawmantleSketchClipWorkerVersion
    })
    process.once('exit', () => child.kill())
  })
}

async function getWorker(): Promise<SketchClipWorker> {
  if (
    globalForSketchClip.drawmantleSketchClipWorker &&
    globalForSketchClip.drawmantleSketchClipWorkerVersion !== WORKER_PROTOCOL_VERSION
  ) {
    const staleWorker = globalForSketchClip.drawmantleSketchClipWorker
    delete globalForSketchClip.drawmantleSketchClipWorker
    delete globalForSketchClip.drawmantleSketchClipWorkerVersion
    try {
      const { child } = await staleWorker
      if (child.exitCode === null) {
        const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()))
        child.kill()
        await exited
      }
    } catch {
      // A failed stale worker has nothing left to clean up.
    }
  }

  if (!globalForSketchClip.drawmantleSketchClipWorker) {
    globalForSketchClip.drawmantleSketchClipWorkerVersion = WORKER_PROTOCOL_VERSION
    globalForSketchClip.drawmantleSketchClipWorker = startWorker().catch((error) => {
      delete globalForSketchClip.drawmantleSketchClipWorker
      delete globalForSketchClip.drawmantleSketchClipWorkerVersion
      throw error
    })
  }
  return await globalForSketchClip.drawmantleSketchClipWorker
}

/** Pull the payload out of a Gradio `POST /call` SSE response body. */
function parseGradioComplete(text: string): unknown {
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === 'event: complete') {
      const dataLine = lines[i + 1] ?? ''
      const json = dataLine.startsWith('data:') ? dataLine.slice(5).trim() : ''
      const parsed = JSON.parse(json)
      // Gradio returns the tuple of outputs; our single output is at [0].
      return Array.isArray(parsed) ? parsed[0] : parsed
    }
  }
  throw new Error('SketchCLIP stream had no complete event')
}

/**
 * Call the SketchCLIP scorer hosted on a Hugging Face Gradio Space via its REST
 * API: POST the inputs to get an event id, then read the SSE result stream.
 */
async function remoteScore(
  image: string,
  candidates: string[],
  target: string,
): Promise<SketchClipResult> {
  const base = REMOTE_ENDPOINT!.replace(/\/$/, '')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS)
  try {
    const started = await fetch(`${base}/gradio_api/call/score`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        data: [image, JSON.stringify(candidates), target, REMOTE_SECRET ?? ''],
      }),
      signal: controller.signal,
    })
    if (!started.ok) {
      const detail = await started.text().catch(() => '')
      throw new Error(`SketchCLIP call ${started.status}: ${detail.slice(0, 200)}`)
    }
    const { event_id: eventId } = (await started.json()) as { event_id?: string }
    if (!eventId) throw new Error('SketchCLIP call returned no event_id')

    const stream = await fetch(`${base}/gradio_api/call/score/${eventId}`, {
      signal: controller.signal,
    })
    if (!stream.ok) throw new Error(`SketchCLIP stream ${stream.status}`)

    const payload = parseGradioComplete(await stream.text())
    if (!payload || typeof payload !== 'object') {
      throw new Error('SketchCLIP returned an unexpected payload')
    }
    if ('error' in payload) {
      throw new Error(`SketchCLIP error: ${(payload as { error: string }).error}`)
    }
    return payload as SketchClipResult
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * ECCV 2024 SketchCLIP의 이미지 조건부 text/vision prompt와 abstraction
 * codebook을 사용해 해당 회차 정답과 전체 후보군의 유사도를 계산한다.
 */
export async function visionScore(dataUrl: string, round: number): Promise<SketchClipResult> {
  const { candidates, target } = visionLabelsForRound(round)
  if (REMOTE_ENDPOINT) {
    return remoteScore(dataUrl, candidates, target)
  }
  const worker = await getWorker()
  const result = await worker.request(dataUrl, candidates, target)
  return {
    score: result.score,
    confidence: result.confidence,
    similarity: result.similarity,
    relativeLogit: result.relativeLogit,
    modelRank: result.modelRank,
    candidateCount: result.candidateCount,
    abstraction: result.abstraction,
  }
}

export const visionModel = MODEL_ID
