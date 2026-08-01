import { NextResponse } from 'next/server'

import { setDisplayNick } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** 표시 이름 설정 — 중복 허용이라 검사 없이 저장하고 리더보드에 즉시 반영한다. */
export async function POST(req: Request): Promise<NextResponse<{ ok: boolean; error?: string }>> {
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
    await setDisplayNick(round, playerId.slice(0, 64), name)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('nickname update failed', error)
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 })
  }
}
