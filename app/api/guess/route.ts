import { NextResponse } from 'next/server'

import type { GuessRequest, GuessResponse } from '@/lib/features'
import { markRankSolved, markSolved, updateRank } from '@/lib/leaderboard-store'
import { rankAnswerForRound } from '@/lib/rank-words'
import { answerForRound, nearWordsForRound } from '@/lib/rounds'

export const dynamic = 'force-dynamic'

/** 한글 한 단어 · 띄어쓰기 무시 비교 */
function normalize(w: string): string {
  return w.replace(/\s+/g, '').trim().toLowerCase()
}

export async function POST(req: Request): Promise<NextResponse<GuessResponse | { error: string }>> {
  let body: GuessRequest
  try {
    body = (await req.json()) as GuessRequest
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const { round, word, playerId, nick, mode } = body ?? {}
  if (typeof round !== 'number' || typeof word !== 'string' || !word.trim()) {
    return NextResponse.json({ error: 'round, word required' }, { status: 400 })
  }

  const isRank = mode === 'rank'
  const answer = isRank ? rankAnswerForRound(round) : answerForRound(round)
  const guess = normalize(word)
  const correct = guess === normalize(answer)
  // 오답 응답에는 정답을 절대 싣지 않는다 — "결이 비슷한지" 여부만.
  const near = !correct && !isRank && nearWordsForRound(round).some((w) => normalize(w) === guess)

  if (correct && typeof playerId === 'string' && playerId.trim()) {
    const pid = playerId.trim().slice(0, 64)
    const safeNick = typeof nick === 'string' && nick.trim() ? nick.trim().slice(0, 40) : '익명'
    try {
      if (isRank) {
        // 맞힘·효율까지 반영해 이 회차의 레이팅을 확정한다.
        const stats = await markRankSolved(round, pid)
        if (stats.attempts > 0) {
          await updateRank(round, pid, safeNick, { solved: true, ...stats })
        }
      } else {
        await markSolved(round, pid)
      }
    } catch (error) {
      console.error('solve bookkeeping failed', error)
    }
  }

  await new Promise((r) => setTimeout(r, 320))

  return NextResponse.json({ correct, near })
}
