import { NextResponse } from 'next/server'

import { openRankHint } from '@/lib/leaderboard-store'
import { RANK_HINT_UNLOCK, RANK_SKETCH_UNLOCK } from '@/lib/rank'
import { rankLetterCountForRound } from '@/lib/rank-words'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * 랭크 힌트 열람. 글자 수는 RANK_HINT_UNLOCK 회, AI 그림은 RANK_SKETCH_UNLOCK 회를
 * 그린 뒤에만 열리고, 열었다는 사실이 서버에 남아 그날 성적이 깎인다.
 * 연습(지난 회차)은 신원을 보내지 않으므로 여기 오지 않는다.
 */
export async function POST(
  req: Request,
): Promise<NextResponse<{ length?: number } | { error: string }>> {
  let body: { round?: number; playerId?: string; kind?: string }
  try {
    body = (await req.json()) as { round?: number; playerId?: string; kind?: string }
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const { round, playerId } = body ?? {}
  const kind = body?.kind === 'sketch' ? 'sketch' : 'letters'
  if (typeof round !== 'number' || typeof playerId !== 'string' || !playerId.trim()) {
    return NextResponse.json({ error: 'round, playerId required' }, { status: 400 })
  }

  try {
    const result = await openRankHint(round, playerId.trim().slice(0, 64), kind)
    if (!result.ok) {
      const need = kind === 'sketch' ? RANK_SKETCH_UNLOCK : RANK_HINT_UNLOCK
      return NextResponse.json({ error: `${need}회를 그린 뒤에 열 수 있어요` }, { status: 403 })
    }
    return NextResponse.json(
      kind === 'sketch' ? {} : { length: rankLetterCountForRound(round) },
    )
  } catch (error) {
    console.error('rank hint failed', error)
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }
}
