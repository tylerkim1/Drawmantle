import { NextResponse } from 'next/server'

import { getGallery } from '@/lib/leaderboard-store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Gallery = { nick: string; drawings: { thumb: string; score: number }[] }

/** 특정 참가자의 이번 회차 그림 전체 — 정답 공개 후에만 클라이언트가 호출한다. */
export async function GET(req: Request): Promise<NextResponse<Gallery | { error: string }>> {
  const { searchParams } = new URL(req.url)
  const round = Number(searchParams.get('round'))
  const target = searchParams.get('id') ?? ''

  if (!Number.isFinite(round) || round <= 0) {
    return NextResponse.json({ error: 'round required' }, { status: 400 })
  }
  if (!/^[0-9a-f]{12}$/.test(target)) {
    return NextResponse.json({ error: 'bad id' }, { status: 400 })
  }

  try {
    return NextResponse.json(await getGallery(round, target))
  } catch (error) {
    console.error('gallery fetch failed', error)
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }
}
