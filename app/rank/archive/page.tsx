'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Shell } from '@/components/ui'
import { band } from '@/lib/band'
import { cx } from '@/lib/cx'
import { dailyPerformance } from '@/lib/rank'
import { rankAnswerForRound, rankCategoryForRound } from '@/lib/rank-words'
import { dateForRound, formatShortDate, todayRound } from '@/lib/rounds'
import { readAllRounds, revealRound, type RoundState } from '@/lib/store'

const WINDOW = 21 // 최근 21회차

/**
 * 지난 랭크 회차 — 연습으로 다시 그릴 수 있고(레이팅 무영향), 정답은 내가
 * '정답 보기'를 눌러야만 열린다. 오늘 회차는 진행 중이라 열 수 없다.
 */
export default function RankArchivePage() {
  const [today] = useState(() => todayRound())
  const [saved, setSaved] = useState<Record<number, RoundState>>({})
  const [ready, setReady] = useState(false)

  const reload = () => setSaved(readAllRounds('rank'))
  useEffect(() => {
    reload()
    setReady(true)
  }, [])

  const rounds: number[] = []
  for (let r = today; r > Math.max(0, today - WINDOW); r--) rounds.push(r)

  const playedCount = Object.values(saved).filter((s) => s.attempts > 0).length
  const solvedCount = Object.values(saved).filter((s) => s.solved).length

  return (
    <Shell panelClassName="lg:max-w-[560px] lg:h-[720px]">
      <header className="flex flex-none items-center justify-between border-b border-line bg-ink px-6 py-5 text-card">
        <div className="font-exp text-[22px] font-black">🏅 지난 랭크 정답</div>
        <Link href="/rank" className="text-[13px] font-bold text-card">
          닫기 ✕
        </Link>
      </header>

      {ready && (
        <div className="flex flex-none items-center justify-between border-b border-line px-6 py-3 text-[12px] font-bold text-muted">
          <span>
            참여 <b className="text-ink">{playedCount}</b>회
          </span>
          <span>
            맞힘 <b className="text-accent">{solvedCount}</b>회
          </span>
        </div>
      )}

      <div className="scroll-y flex flex-1 flex-col gap-[10px] px-5 py-4">
        {rounds.map((r) => (
          <RankArchiveCard
            key={r}
            round={r}
            today={today}
            state={saved[r]}
            ready={ready}
            onReveal={() => {
              revealRound(r, 'rank')
              reload()
            }}
          />
        ))}
      </div>
    </Shell>
  )
}

function RankArchiveCard({
  round,
  today,
  state,
  ready,
  onReveal,
}: {
  round: number
  today: number
  state?: RoundState
  ready: boolean
  onReveal: () => void
}) {
  const isToday = round === today
  const revealed = !!state?.solved || !!state?.revealed
  const played = !!state && state.attempts > 0
  const solved = !!state?.solved
  const b = played ? band(state!.best) : null
  // 그날의 성적(0~100) — 레이팅에 들어가는 값과 같은 계산이다.
  const performance = played
    ? dailyPerformance({ solved, best: state!.best, attempts: state!.attempts })
    : 0

  if (!ready) {
    return <div className="h-[76px] flex-none border border-line opacity-40" />
  }

  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-exp text-[17px] font-black">#{round}</span>
          <span className="text-[12px] text-muted">
            {isToday ? '오늘' : formatShortDate(dateForRound(round))}
          </span>
          <span className="truncate text-[11px] font-bold text-muted">
            {rankCategoryForRound(round)}
          </span>
        </div>
        <div className="truncate text-[14px] font-bold">
          {isToday
            ? '정답 · 진행 중 🤫'
            : revealed
              ? `정답 · ${rankAnswerForRound(round)}`
              : '정답 · 아직 안 봤어요'}
        </div>
      </div>

      {played ? (
        <div className="flex-none text-right">
          <div className="font-exp text-[22px] font-black leading-none" style={{ color: b!.color }}>
            {state!.best}
          </div>
          <div className={cx('text-[10px] font-extrabold', solved ? 'text-accent' : 'text-muted')}>
            {solved ? `맞힘 ✓ · 성적 ${performance}` : `미완성 · 성적 ${performance}`}
          </div>
        </div>
      ) : (
        <span className="flex-none text-[12px] font-bold text-muted">미참여</span>
      )}
    </>
  )

  // 오늘 회차만 실전이다. 지난 회차는 연습으로만 열린다(레이팅 무영향).
  if (isToday) {
    return (
      <Link
        href="/rank/play"
        className="flex items-center gap-[14px] border border-line bg-field px-4 py-[14px] text-ink no-underline hover:no-underline"
      >
        {body}
        <span className="flex-none text-[12px] font-extrabold text-accent">도전 →</span>
      </Link>
    )
  }

  return (
    <div className="border border-line">
      <div className="flex items-center gap-[14px] px-4 py-[14px]">{body}</div>
      {!revealed && (
        <div className="flex gap-2 border-t border-line px-4 py-2">
          <Link
            href={`/rank/play?round=${round}`}
            className="text-[12px] font-extrabold text-accent"
          >
            연습으로 그려보기 →
          </Link>
          <button
            type="button"
            onClick={() => {
              if (confirm(`#${round} 정답을 열어볼까요? 다시 숨길 수 없어요.`)) onReveal()
            }}
            className="ml-auto cursor-pointer text-[12px] font-bold text-muted underline-offset-2 hover:underline"
          >
            정답 보기
          </button>
        </div>
      )}
    </div>
  )
}
