import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { join } from 'node:path'

import { rankVisionLabelForRound } from '@/lib/rank-words'
import { visionLabelForRound } from '@/lib/rounds'

const MODEL_ID = 'Hmrishav/SketchCLIP'
const WORKER_PROTOCOL_VERSION = 2
const STARTUP_TIMEOUT_MS = 30_000
const INFERENCE_TIMEOUT_MS = 30_000

// When SKETCHCLIP_ENDPOINT is set (production on Vercel), scoring is proxied to
// a remote inference service (Hugging Face Space). Otherwise we spawn the local
// Python worker for development.
const REMOTE_ENDPOINT = process.env.SKETCHCLIP_ENDPOINT
/**
 * CPU 전용 폴백 Space(space-cpu/). GPU 할당량이 바닥나거나 대기열에 밀렸을 때
 * 여기로 넘어간다 — 요청당 몇 초 느리지만 할당량이 없어 채점이 멈추지 않는다.
 */
const REMOTE_CPU_ENDPOINT = process.env.SKETCHCLIP_CPU_ENDPOINT
const REMOTE_SECRET = process.env.SKETCHCLIP_SECRET
/**
 * Hugging Face 액세스 토큰(선택). ZeroGPU 는 익명 호출을 대기열 맨 뒤로 돌리고
 * "No GPU was available after 60s" 로 끊어버린다. 토큰을 붙이면 그 계정 우선순위로
 * 처리돼 대기가 크게 줄어든다.
 */
const HF_TOKEN = process.env.HF_TOKEN
// ZeroGPU 가 자체적으로 60초까지 기다리므로 그보다 넉넉히 잡는다.
const REMOTE_TIMEOUT_MS = 150_000

/** GPU 대기열에 밀려 실패한 경우 — 잠시 후 다시 시도하면 되는 상황이다. */
export class GpuBusyError extends Error {
  constructor() {
    super('SketchCLIP GPU queue is full')
    this.name = 'GpuBusyError'
  }
}

/** ZeroGPU 무료 일일 할당량이 바닥난 경우. */
class GpuQuotaError extends Error {
  constructor() {
    super('ZeroGPU daily quota exhausted')
    this.name = 'GpuQuotaError'
  }
}

type SketchClipResult = {
  score: number
  /** 그림·정답 단어 임베딩의 코사인 유사도 (점수의 근거) */
  similarity: number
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
          similarity: message.similarity,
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
  useToken = true,
  endpoint = REMOTE_ENDPOINT,
): Promise<SketchClipResult> {
  const base = endpoint!.replace(/\/$/, '')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS)
  try {
    const auth: Record<string, string> =
      useToken && HF_TOKEN ? { authorization: `Bearer ${HF_TOKEN}` } : {}
    const started = await fetch(`${base}/gradio_api/call/score`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...auth },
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
      headers: auth,
      signal: controller.signal,
    })
    if (!stream.ok) throw new Error(`SketchCLIP stream ${stream.status}`)

    const payload = parseGradioComplete(await stream.text())
    if (!payload || typeof payload !== 'object') {
      throw new Error('SketchCLIP returned an unexpected payload')
    }
    if ('error' in payload) {
      const message = String((payload as { error: string }).error)
      // ZeroGPU 대기열이 밀렸을 때 — 모델 문제가 아니라 잠시 후면 되는 상황.
      if (/no gpu was available/i.test(message)) throw new GpuBusyError()
      // 토큰 계정의 하루치 GPU 할당량이 바닥났을 때.
      if (/exceeded your free zerogpu quota/i.test(message)) throw new GpuQuotaError()
      throw new Error(`SketchCLIP error: ${message}`)
    }
    return payload as SketchClipResult
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * ECCV 2024 SketchCLIP의 이미지 조건부 text/vision prompt와 abstraction
 * codebook으로 그림과 해당 회차 정답 단어의 임베딩 유사도를 계산한다.
 * 다른 단어와 순위를 겨루지 않으므로 라벨 하나만 넘긴다.
 */
export async function visionScore(
  dataUrl: string,
  round: number,
  isRank = false,
): Promise<SketchClipResult> {
  const target = isRank ? rankVisionLabelForRound(round) : visionLabelForRound(round)
  if (REMOTE_ENDPOINT) {
    try {
      try {
        return await remoteScore(dataUrl, [target], target)
      } catch (error) {
        // 토큰 계정의 하루 할당량이 끝났으면 익명으로 한 번 더 — 우선순위는 낮지만
        // 별도 대기열이라 대개는 채점이 된다. 게임이 멈추는 것보다 낫다.
        if (error instanceof GpuQuotaError && HF_TOKEN) {
          console.warn('ZeroGPU quota exhausted for the token — retrying anonymously')
          return await remoteScore(dataUrl, [target], target, false)
        }
        throw error
      }
    } catch (error) {
      // GPU 가 어떤 이유로든 못 받아주면(할당량·대기열·시간초과) CPU Space 로.
      // 몇 초 느린 채점이 채점 불가보다 낫다. 진짜 모델 오류는 그대로 던진다.
      const gpuUnavailable =
        error instanceof GpuQuotaError ||
        error instanceof GpuBusyError ||
        (error instanceof Error && error.name === 'AbortError')
      if (gpuUnavailable && REMOTE_CPU_ENDPOINT) {
        console.warn('GPU unavailable — falling back to the CPU space')
        return await remoteScore(dataUrl, [target], target, false, REMOTE_CPU_ENDPOINT)
      }
      throw error
    }
  }
  const worker = await getWorker()
  const result = await worker.request(dataUrl, [target], target)
  return {
    score: result.score,
    similarity: result.similarity,
    abstraction: result.abstraction,
  }
}

export const visionModel = MODEL_ID
