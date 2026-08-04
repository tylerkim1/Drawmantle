import { NextResponse } from 'next/server'

import { getMyRank, getRank, type RankBoard } from '@/lib/leaderboard-store'
import { PLACEMENT_ROUNDS, weekOf } from '@/lib/rank'
import { todayRound } from '@/lib/rounds'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: Request): Promise<NextResponse<RankBoard | { error: string }>> {
  const { searchParams } = new URL(req.url)
  const scope = searchParams.get('scope') === 'week' ? 'week' : 'total'
  const playerId = searchParams.get('playerId') || undefined

  try {
    const data = await getRank(scope, weekOf(todayRound()), playerId)

    // 배치 중이라 랭킹 표에 없더라도 내 티어는 보여줘야 한다.
    if (playerId && !data.me) {
      const mine = await getMyRank(playerId)
      if (mine.rounds > 0) {
        data.me = {
          rank: 0,
          nick: '나',
          rating: mine.rating,
          rounds: mine.rounds,
          placing: mine.rounds < PLACEMENT_ROUNDS,
          me: true,
        }
      }
    }
    return NextResponse.json(data)
  } catch (error) {
    console.error('rank fetch failed', error)
    return NextResponse.json({ error: 'rank unavailable' }, { status: 503 })
  }
}
