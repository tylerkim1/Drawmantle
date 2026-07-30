import { NextResponse } from 'next/server'

import type { ScoreRequest, ScoreResponse } from '@/lib/features'
import { rankFor } from '@/lib/leaderboard'
import { visionScore } from '@/lib/vision-score'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request): Promise<NextResponse<ScoreResponse | { error: string }>> {
  let body: ScoreRequest
  try {
    body = (await req.json()) as ScoreRequest
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const { round, features, image } = body ?? {}
  if (
    typeof round !== 'number' ||
    !features ||
    typeof features.strokes !== 'number' ||
    typeof image !== 'string'
  ) {
    return NextResponse.json({ error: 'round, features, image required' }, { status: 400 })
  }
  if (features.strokes <= 0) {
    return NextResponse.json({ error: 'empty canvas' }, { status: 422 })
  }

  try {
    const modelResult = await visionScore(image, round)
    const { rank, total } = rankFor(round, modelResult.score)
    return NextResponse.json({ ...modelResult, rank, total })
  } catch (error) {
    console.error('vision scoring failed', error)
    return NextResponse.json({ error: 'vision model unavailable' }, { status: 503 })
  }
}
