import { NextResponse } from 'next/server'

import { getRank, type RankBoard } from '@/lib/leaderboard-store'
import { weekOf } from '@/lib/rank'
import { todayRound } from '@/lib/rounds'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: Request): Promise<NextResponse<RankBoard | { error: string }>> {
  const { searchParams } = new URL(req.url)
  const scope = searchParams.get('scope') === 'week' ? 'week' : 'total'
  const playerId = searchParams.get('playerId') || undefined

  try {
    const data = await getRank(scope, weekOf(todayRound()), playerId)
    return NextResponse.json(data)
  } catch (error) {
    console.error('rank fetch failed', error)
    return NextResponse.json({ error: 'rank unavailable' }, { status: 503 })
  }
}
