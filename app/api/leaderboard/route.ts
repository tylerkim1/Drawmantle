import { NextResponse } from 'next/server'

import { getLeaderboard, type Leaderboard } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: Request): Promise<NextResponse<Leaderboard | { error: string }>> {
  const { searchParams } = new URL(req.url)
  const round = Number(searchParams.get('round'))
  const playerId = searchParams.get('playerId') || undefined

  if (!Number.isFinite(round) || round <= 0) {
    return NextResponse.json({ error: 'round required' }, { status: 400 })
  }

  try {
    const data = await getLeaderboard(round, playerId)
    return NextResponse.json(data)
  } catch (error) {
    console.error('leaderboard fetch failed', error)
    return NextResponse.json({ error: 'leaderboard unavailable' }, { status: 503 })
  }
}
