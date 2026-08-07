'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { BtnLink, Shell } from '@/components/ui'
import { cx } from '@/lib/cx'
import type { RankBoard, RankRow } from '@/lib/leaderboard-store'
import { COUNTED_BEST, PLACEMENT_ROUNDS, RECENT_WINDOW, nextTier, tierOf } from '@/lib/rank'
import { todayRound } from '@/lib/rounds'
import { getPlayerId, useRoundState } from '@/lib/store'

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }

export default function RankPage() {
  const [board, setBoard] = useState<RankBoard | null>(null)
  const [round] = useState(() => todayRound())
  const { state, ready } = useRoundState(round, 'rank')

  useEffect(() => {
    let cancelled = false
    fetch(`/api/rank?playerId=${encodeURIComponent(getPlayerId())}`)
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
  }, [])

  const entries = board?.entries ?? []
  const meInList = entries.some((e) => e.me)
  const me = board?.me ?? null
  const playedToday = ready && state.attempts > 0
  const solvedToday = ready && state.solved

  return (
    <Shell panelClassName="lg:max-w-[560px] lg:h-[820px]">
      <header className="flex flex-none items-center justify-between border-b border-line bg-ink px-6 py-5 text-card">
        <div className="font-exp text-[22px] font-black">
          🏅 랭크 <span className="text-[13px] font-bold opacity-70">(테스팅)</span>
        </div>
        <Link href="/" className="text-[13px] font-bold text-card">
          닫기 ✕
        </Link>
      </header>

      {/* 내 티어 */}
      <div className="flex-none border-b border-line px-6 py-5">
        {me ? (
          <MyTier row={me} />
        ) : (
          <div className="text-[14px] text-muted">
            아직 랭크 기록이 없어요. {PLACEMENT_ROUNDS}판을 하면 티어가 정해져요.
          </div>
        )}

        <BtnLink
          href="/rank/play"
          variant={solvedToday ? 'ghost' : 'primary'}
          size="sm"
          className="mt-4 block w-full"
        >
          {solvedToday
            ? '오늘 랭크 완료 · 다시 보기'
            : playedToday
              ? '오늘의 랭크 이어 그리기'
              : '오늘의 랭크 도전하기'}
        </BtnLink>
      </div>

      <div className="flex flex-none items-center justify-between border-b border-line bg-field px-6 py-3">
        <span className="text-[13px] font-extrabold">티어 랭킹</span>
        <Link href="/rank/archive" className="text-[13px] font-bold">
          지난 랭크 정답 →
        </Link>
      </div>

      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-[6px] px-5 py-4">
        {!board && <div className="py-12 text-center text-[14px] text-muted">불러오는 중…</div>}
        {board && entries.length === 0 && (
          <div className="py-12 text-center text-[14px] text-muted">아직 기록이 없어요.</div>
        )}
        {entries.map((row) => (
          <RankRowView key={`${row.rank}-${row.nick}`} row={row} />
        ))}
        {me && !meInList && (
          <>
            <div className="my-1 text-center text-[12px] font-bold text-muted">⋯</div>
            <RankRowView row={me} />
          </>
        )}
      </div>

      <div className="flex-none border-t border-line px-6 py-4">
        <div className="text-[11px] font-extrabold tracking-[2px] text-muted">랭크 규칙</div>
        <p className="pretty mt-2 text-[13px] leading-[1.55] text-muted">
          랭크 모드는 <b className="text-ink">카테고리만 주고</b> 일반 모드와 다른 단어로
          진행돼요. <b className="text-ink">20회</b>를 그리면 글자 수, <b className="text-ink">40회</b>를
          그리면 AI 그림 힌트가 열려요. 열고 맞히면 그날 성적이 각각 40%·25% 깎이지만,
          힌트를 써도 맞히면 못 맞힌 날보다는 항상 높아요. 하루 성적(0~100)은 맞혔는지,
          유사도, 시도 횟수로 정해져요.
          레이팅은 <b className="text-ink">최근 {RECENT_WINDOW}판 중 잘한 {COUNTED_BEST}판의 평균</b>이라,
          하루 망쳐도 무너지지 않지만 매일 참여만으로도 오르지 않아요.
        </p>
      </div>
    </Shell>
  )
}

function MyTier({ row }: { row: RankRow }) {
  const tier = tierOf(row.rating)
  const next = nextTier(row.rating)

  return (
    <div>
      <div className="text-[11px] font-extrabold tracking-[2px] text-muted">내 티어</div>
      <div className="mt-1 flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-[34px] leading-none">{tier.icon}</span>
          <div>
            <div className="flex items-baseline gap-[6px]">
              {row.placing && (
                <span className="border border-line px-[5px] py-px text-[10px] font-extrabold text-muted">
                  잠정
                </span>
              )}
              <span
                className="font-exp text-[26px] font-black leading-none"
                style={{ color: tier.color }}
              >
                {tier.name}
              </span>
            </div>
            <div className="mt-1 text-[12px] font-bold text-muted">{row.rounds}판 참여</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-bold text-muted">레이팅</div>
          <div className="font-exp text-[32px] font-black leading-none">{row.rating.toFixed(1)}</div>
        </div>
      </div>

      {/* 티어 진행 바 */}
      <div className="mt-3 h-[10px] w-full border border-line bg-field">
        <div className="h-full bg-ink" style={{ width: `${Math.max(2, row.rating)}%` }} />
      </div>
      <div className="mt-1 text-[12px] font-bold text-muted">
        {row.placing
          ? `한 판 성적으로 낸 잠정 티어예요 · ${PLACEMENT_ROUNDS}판을 채우면 확정되고 랭킹에 올라가요 (${row.rounds}/${PLACEMENT_ROUNDS})`
          : next
            ? `${next.tier.name}까지 ${next.remaining}`
            : '최고 티어예요'}
      </div>
    </div>
  )
}

function RankRowView({ row }: { row: RankRow }) {
  const tier = tierOf(row.rating)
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
        <div className="text-[11px] font-bold text-muted">
          {tier.icon} {tier.name} · {row.rounds}판
        </div>
      </div>
      <div className="flex-none font-exp text-[20px] font-black">{row.rating.toFixed(1)}</div>
    </div>
  )
}
