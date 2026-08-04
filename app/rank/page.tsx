'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Shell } from '@/components/ui'
import { cx } from '@/lib/cx'
import type { RankBoard, RankRow } from '@/lib/leaderboard-store'
import {
  EFFICIENCY_FREE_ATTEMPTS,
  MAX_DAILY,
  SOLVE_POINTS,
  weekOf,
  weekRange,
} from '@/lib/rank'
import { todayRound } from '@/lib/rounds'
import { getPlayerId } from '@/lib/store'

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }

type Scope = 'total' | 'week'

export default function RankPage() {
  const [scope, setScope] = useState<Scope>('total')
  const [board, setBoard] = useState<RankBoard | null>(null)
  const [round] = useState(() => todayRound())

  useEffect(() => {
    let cancelled = false
    setBoard(null)
    fetch(`/api/rank?scope=${scope}&playerId=${encodeURIComponent(getPlayerId())}`)
      .then((r) => (r.ok ? (r.json() as Promise<RankBoard>) : null))
      .then((d) => {
        if (!cancelled) setBoard(d ?? { entries: [], me: null })
      })
      .catch(() => {
        if (!cancelled) setBoard({ entries: [], me: null })
      })
    return () => {
      cancelled = true
    }
  }, [scope])

  const week = weekRange(weekOf(round))
  const entries = board?.entries ?? []
  const meInList = entries.some((e) => e.me)

  return (
    <Shell panelClassName="lg:max-w-[560px] lg:h-[760px]">
      <header className="flex flex-none items-center justify-between border-b border-line px-6 py-5">
        <div className="font-exp text-[22px] font-black">랭킹</div>
        <Link href="/" className="text-[13px] font-bold">
          닫기 ✕
        </Link>
      </header>

      <div className="flex flex-none border-b border-line">
        {(
          [
            ['total', '누적'],
            ['week', `이번 주 (#${week.first}~${week.last})`],
          ] as [Scope, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setScope(key)}
            className={cx(
              'flex-1 cursor-pointer px-4 py-3 text-[13px] font-extrabold',
              scope === key ? 'bg-ink text-card' : 'bg-card text-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-[6px] px-5 py-4">
        {!board && <div className="py-12 text-center text-[14px] text-muted">불러오는 중…</div>}
        {board && entries.length === 0 && (
          <div className="py-12 text-center text-[14px] text-muted">아직 기록이 없어요.</div>
        )}
        {entries.map((row) => (
          <RankRowView key={`${row.rank}-${row.nick}`} row={row} />
        ))}
        {board?.me && !meInList && (
          <>
            <div className="my-1 text-center text-[12px] font-bold text-muted">⋯</div>
            <RankRowView row={board.me} />
          </>
        )}
      </div>

      <div className="flex-none border-t border-line px-6 py-4">
        <div className="text-[11px] font-extrabold tracking-[2px] text-muted">점수 계산</div>
        <p className="pretty mt-2 text-[13px] leading-[1.55] text-muted">
          하루 점수는 <b className="text-ink">맞히면 {SOLVE_POINTS}점</b> + <b className="text-ink">최고 유사도</b> +{' '}
          <b className="text-ink">효율</b>(맞힌 경우, {EFFICIENCY_FREE_ATTEMPTS}번까지 그릴수록 보너스가 줄고 넘기면 감점)로
          하루 최대 {MAX_DAILY}점이에요. 순위는 총합이 아니라 <b className="text-ink">하루 점수의 평균</b>이라,
          매일 참여하는 것만으로는 오르지 않아요.
        </p>
      </div>
    </Shell>
  )
}

function RankRowView({ row }: { row: RankRow }) {
  return (
    <div
      className={cx(
        'flex items-center gap-3 border px-3 py-[10px]',
        row.me ? 'border-accent bg-hl' : 'border-line',
      )}
    >
      <div className="w-[38px] flex-none text-center font-exp text-[15px] font-black text-muted">
        {MEDALS[row.rank] ?? row.rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-[6px]">
          <span className={cx('truncate text-[14px] font-bold', row.me ? 'text-accent' : 'text-ink')}>
            {row.nick}
          </span>
          {row.me && (
            <span className="flex-none bg-accent px-[6px] py-px text-[10px] font-extrabold text-white">
              나
            </span>
          )}
        </div>
        <div className="text-[11px] font-bold text-muted">{row.rounds}회 참여</div>
      </div>
      <div className="flex-none font-exp text-[20px] font-black">{row.rating.toFixed(1)}</div>
    </div>
  )
}
