import { NextResponse } from 'next/server'

import { claimNickname } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request): Promise<NextResponse<{ ok: boolean; reason?: string; error?: string }>> {
  let body: { round?: unknown; playerId?: unknown; nick?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 })
  }

  const { round, playerId, nick } = body ?? {}
  if (typeof round !== 'number' || !Number.isFinite(round) || round <= 0) {
    return NextResponse.json({ ok: false, error: 'round required' }, { status: 400 })
  }
  if (typeof playerId !== 'string' || !playerId.trim()) {
    return NextResponse.json({ ok: false, error: 'playerId required' }, { status: 400 })
  }
  const name = typeof nick === 'string' ? nick.trim() : ''
  if (name.length < 1 || name.length > 12) {
    return NextResponse.json({ ok: false, error: 'length' }, { status: 400 })
  }

  try {
    const result = await claimNickname(round, playerId.slice(0, 64), name)
    return NextResponse.json(result)
  } catch (error) {
    console.error('nickname claim failed', error)
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 })
  }
}
