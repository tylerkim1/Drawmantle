import { NextResponse } from 'next/server'

import type { ScoreRequest, ScoreResponse } from '@/lib/features'
import { submitScore, updateRank } from '@/lib/leaderboard-store'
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

  const { round, features, image, playerId, nick, thumb, attempt } = body ?? {}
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

    // 점수는 서버가 이미지에서 직접 계산하므로 클라이언트가 위조할 수 없다.
    const pid = typeof playerId === 'string' && playerId.trim() ? playerId.trim().slice(0, 64) : null
    const safeNick =
      typeof nick === 'string' && nick.trim() ? nick.trim().slice(0, 40) : '익명'

    const safeThumb =
      typeof thumb === 'string' && thumb.startsWith('data:image/') ? thumb.slice(0, 200_000) : undefined

    const safeAttempt =
      typeof attempt === 'number' && Number.isFinite(attempt) && attempt >= 1
        ? Math.min(Math.floor(attempt), 999)
        : undefined

    let rank = 1
    let total = 1
    if (pid) {
      const ranked = await submitScore(
        round,
        pid,
        safeNick,
        modelResult.score,
        safeThumb,
        safeAttempt,
      )
      rank = ranked.rank
      total = ranked.total

      // 아직 못 맞힌 상태의 랭크 점수(유사도만) 반영. 정답을 맞히면 /api/guess 가
      // 맞힘·효율까지 더해 다시 계산한다.
      try {
        await updateRank(round, pid, safeNick, {
          solved: false,
          best: ranked.best,
          attempts: safeAttempt ?? 1,
        })
      } catch (error) {
        console.error('updateRank failed', error)
      }
    }

    return NextResponse.json({ ...modelResult, rank, total })
  } catch (error) {
    console.error('vision scoring failed', error)
    return NextResponse.json({ error: 'vision model unavailable' }, { status: 503 })
  }
}
