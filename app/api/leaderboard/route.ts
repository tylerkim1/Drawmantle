import { NextResponse } from 'next/server'

import { getLeaderboard, type Leaderboard } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: Request): Promise<NextResponse<Leaderboard | { error: string }>> {
  const { searchParams } = new URL(req.url)
  const round = Number(searchParams.get('round'))
  const playerId = searchParams.get('playerId') || undefined
  // 클라이언트는 정답을 맞힌(또는 지난 회차) 경우에만 thumbs=1 을 붙인다.
  const withThumbs = searchParams.get('thumbs') === '1'

  if (!Number.isFinite(round) || round <= 0) {
    return NextResponse.json({ error: 'round required' }, { status: 400 })
  }

  try {
    const data = await getLeaderboard(round, playerId, { withThumbs })
    return NextResponse.json(data)
  } catch (error) {
    console.error('leaderboard fetch failed', error)
    return NextResponse.json({ error: 'leaderboard unavailable' }, { status: 503 })
  }
}
