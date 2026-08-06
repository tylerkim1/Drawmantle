import { NextResponse } from 'next/server'

import type { ScoreRequest, ScoreResponse } from '@/lib/features'
import { submitRankAttempt, submitScore, updateRank } from '@/lib/leaderboard-store'
import { GpuBusyError, visionScore } from '@/lib/vision-score'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request): Promise<NextResponse<ScoreResponse | { error: string }>> {
  let body: ScoreRequest
  try {
    body = (await req.json()) as ScoreRequest
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const { round, features, image, playerId, nick, thumb, attempt, mode } = body ?? {}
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

  const isRank = mode === 'rank'

  try {
    const modelResult = await visionScore(image, round, isRank)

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

    if (pid && isRank) {
      // 랭크 모드는 공개 리더보드 없이 레이팅만 움직인다.
      const stats = await submitRankAttempt(round, pid, modelResult.score, safeAttempt ?? 1)
      try {
        await updateRank(round, pid, safeNick, { solved: false, ...stats })
      } catch (error) {
        console.error('updateRank failed', error)
      }
    } else if (pid) {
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
    }

    return NextResponse.json({ ...modelResult, rank, total })
  } catch (error) {
    if (error instanceof GpuBusyError) {
      console.warn('scoring skipped — ZeroGPU queue full')
      return NextResponse.json({ error: 'gpu busy' }, { status: 429 })
    }
    console.error('vision scoring failed', error)
    // 실패 원인을 짧게 실어 보낸다 — 배포된 뒤에는 서버 로그를 볼 수 없어서
    // 이게 없으면 "왜 안 되는지"를 추측만 하게 된다. 비밀 값은 담지 않는다.
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    return NextResponse.json(
      { error: 'vision model unavailable', reason: reason.slice(0, 300) },
      { status: 503 },
    )
  }
}
