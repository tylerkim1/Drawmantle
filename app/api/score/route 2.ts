import { NextResponse } from 'next/server'

import type { DrawFeatures, ScoreRequest, ScoreResponse } from '@/lib/features'
import { rankFor } from '@/lib/leaderboard'

export const dynamic = 'force-dynamic'

/* ────────────────────────────────────────────────────────────────
   유사도 스텁.
   실제 모델 대신 그림 특징의 해시 + 구도 휴리스틱으로 점수를 만든다.
   같은 그림이면 항상 같은 점수가 나오도록 결정론적으로 계산한다.
   ──────────────────────────────────────────────────────────────── */

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  }
  return h >>> 0
}

/** 정규분포처럼 가운데가 좋은 점수를 주는 종형 가중치 */
function bell(value: number, ideal: number, spread: number): number {
  const d = (value - ideal) / spread
  return Math.exp(-0.5 * d * d) // 0~1
}

function scoreFrom(features: DrawFeatures, round: number): number {
  const { strokes, points, ink, coverage, aspect, cx, cy } = features

  // 그림 자체의 지문 — 같은 그림 = 같은 점수
  const fingerprint = hash(
    [
      round,
      strokes,
      Math.round(points / 4),
      Math.round(ink / 20),
      Math.round(coverage * 60),
      Math.round(aspect * 20),
      Math.round(cx * 20),
      Math.round(cy * 20),
    ].join('|'),
  )

  // 모델이 어떻게 볼지 모르는 부분 — 22~67
  let score = 22 + (fingerprint % 46)

  // 아래 휴리스틱은 전부 -절반~+절반 로 중심을 맞춘다.
  // 합쳐서 대략 ±27점, 즉 잘 그리면 오르지만 구도만으로 만점이 되진 않는다.

  // 캔버스를 적당히 채웠는가 (0.45 근처가 이상적)
  score += (bell(coverage, 0.45, 0.26) - 0.5) * 20

  // 획 수 — 너무 적거나(선 하나) 너무 많으면(뭉갬) 감점
  score += (bell(strokes, 7, 6) - 0.5) * 12

  // 선 밀도 — 획 대비 길이가 지나치게 짧으면 감점
  const density = strokes > 0 ? ink / strokes : 0
  score += (bell(density, 320, 300) - 0.5) * 8

  // 중앙 구도 보너스
  score += (bell(Math.hypot(cx - 0.5, cy - 0.5), 0, 0.25) - 0.5) * 8

  // 가로세로비가 극단적이면 감점
  score += (bell(aspect, 1, 0.9) - 0.5) * 6

  // 거의 빈 그림 방어
  if (strokes === 0 || ink < 40) score = Math.min(score, 9)

  return Math.max(3, Math.min(97, Math.round(score)))
}

export async function POST(req: Request): Promise<NextResponse<ScoreResponse | { error: string }>> {
  let body: ScoreRequest
  try {
    body = (await req.json()) as ScoreRequest
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const { round, features } = body ?? {}
  if (typeof round !== 'number' || !features || typeof features.strokes !== 'number') {
    return NextResponse.json({ error: 'round, features required' }, { status: 400 })
  }
  if (features.strokes <= 0) {
    return NextResponse.json({ error: 'empty canvas' }, { status: 422 })
  }

  const score = scoreFrom(features, round)
  const { rank, total } = rankFor(round, score)

  // 모델 추론 대기 흉내 — 시안의 "1~3초" 로딩 화면이 실제로 보이도록
  await new Promise((r) => setTimeout(r, 700 + (hash(String(score)) % 800)))

  return NextResponse.json({ score, rank, total })
}
