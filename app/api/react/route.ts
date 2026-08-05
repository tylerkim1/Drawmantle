import { NextResponse } from 'next/server'

import { REACTION_TYPES, react, type ReactionType } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** 리더보드 그림에 반응(👍/😲) 남기기 — 같은 그림·같은 반응은 1인 1회. */
export async function POST(
  req: Request,
): Promise<
  NextResponse<{ ok: boolean; active?: boolean; like?: number; wow?: number; error?: string }>
> {
  let body: { round?: unknown; playerId?: unknown; target?: unknown; type?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid json' }, { status: 400 })
  }

  const { round, playerId, target, type } = body ?? {}
  if (typeof round !== 'number' || !Number.isFinite(round) || round <= 0) {
    return NextResponse.json({ ok: false, error: 'round required' }, { status: 400 })
  }
  if (typeof playerId !== 'string' || !playerId.trim()) {
    return NextResponse.json({ ok: false, error: 'playerId required' }, { status: 400 })
  }
  if (typeof target !== 'string' || !/^[0-9a-f]{12}$/.test(target)) {
    return NextResponse.json({ ok: false, error: 'bad target' }, { status: 400 })
  }
  if (typeof type !== 'string' || !REACTION_TYPES.includes(type as ReactionType)) {
    return NextResponse.json({ ok: false, error: 'bad type' }, { status: 400 })
  }

  try {
    const result = await react(round, playerId.trim().slice(0, 64), target, type as ReactionType)
    return NextResponse.json(result)
  } catch (error) {
    console.error('react failed', error)
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 })
  }
}
