import { NextResponse } from 'next/server'

import type { GuessRequest, GuessResponse } from '@/lib/features'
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

  const { round, word } = body ?? {}
  if (typeof round !== 'number' || typeof word !== 'string' || !word.trim()) {
    return NextResponse.json({ error: 'round, word required' }, { status: 400 })
  }

  const guess = normalize(word)
  const correct = guess === normalize(answerForRound(round))
  // 오답 응답에는 정답을 절대 싣지 않는다 — "결이 비슷한지" 여부만.
  const near = !correct && nearWordsForRound(round).some((w) => normalize(w) === guess)

  await new Promise((r) => setTimeout(r, 320))

  return NextResponse.json({ correct, near })
}
