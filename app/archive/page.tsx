'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Shell } from '@/components/ui'
import { band } from '@/lib/band'
import { cx } from '@/lib/cx'
import { answerForRound, dateForRound, formatShortDate, todayRound } from '@/lib/rounds'
import { glyphForWord } from '@/lib/sketches'
import { readAllRounds, type RoundState } from '@/lib/store'

const WINDOW = 21 // 최근 21회차

export default function ArchivePage() {
  const [today] = useState(() => todayRound())
  const [saved, setSaved] = useState<Record<number, RoundState>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setSaved(readAllRounds())
    setReady(true)
  }, [])

  const rounds: number[] = []
  for (let r = today; r > Math.max(0, today - WINDOW); r--) rounds.push(r)

  const playedCount = Object.values(saved).filter((s) => s.attempts > 0).length
  const solvedCount = Object.values(saved).filter((s) => s.solved).length

  return (
    <Shell panelClassName="lg:max-w-[560px] lg:h-[720px]">
      <header className="flex flex-none items-center justify-between border-b border-line px-6 py-5">
        <div className="font-exp text-[22px] font-black">지난 회차</div>
        <Link href="/" className="text-[13px] font-bold">
          닫기 ✕
        </Link>
      </header>

      {ready && (
        <div className="flex flex-none items-center justify-between border-b border-line px-6 py-3 text-[12px] font-bold text-muted">
          <span>
            플레이 <b className="text-ink">{playedCount}</b>회
          </span>
          <span>
            맞힘 <b className="text-accent">{solvedCount}</b>회
          </span>
        </div>
      )}

      <div className="scroll-y flex flex-1 flex-col gap-[10px] px-5 py-4">
        {rounds.map((r) => (
          <ArchiveCard key={r} round={r} today={today} state={saved[r]} ready={ready} />
        ))}
      </div>
    </Shell>
  )
}

function ArchiveCard({
  round,
  today,
  state,
  ready,
}: {
  round: number
  today: number
  state?: RoundState
  ready: boolean
}) {
  const isToday = round === today
  const played = !!state && state.attempts > 0
  const solved = !!state?.solved
  // 직접 해본 회차만 정답을 보여준다. 안 해본 지난 회차는 지금이라도 풀 수 있으니 가린다.
  const revealed = solved || (!isToday && played)
  const answer = answerForRound(round)
  const b = played ? band(state!.best) : null

  if (ready && !played) {
    // 지난 회차도 지금 도전할 수 있다(연습). 오늘 것은 평소대로.
    const body = (
      <>
        <div className="flex h-[56px] w-[56px] flex-none items-center justify-center border border-line bg-field text-muted">
          ?
        </div>
        <div className="flex-1">
          <div className="font-exp text-[17px] font-black">#{round}</div>
          <div className="text-[13px] font-bold text-muted">
            {isToday ? '오늘 · 미플레이' : `${formatShortDate(dateForRound(round))} · 미플레이`}
          </div>
        </div>
        <span className="text-[12px] font-extrabold text-accent">
          {isToday ? '플레이 →' : '지금 해보기 →'}
        </span>
      </>
    )

    return (
      <Link
        href={isToday ? '/play' : `/play?round=${round}`}
        className="flex items-center gap-[14px] border border-dashed border-line px-4 py-[14px] text-ink no-underline opacity-60 hover:no-underline hover:opacity-100"
      >
        {body}
      </Link>
    )
  }

  const inner = (
    <>
      <div className="h-[56px] w-[56px] flex-none border border-line bg-paper">
        {state?.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={state.thumb} alt="내 그림" className="h-full w-full object-contain" />
        ) : (
          <svg
            viewBox="0 0 100 100"
            className="h-full w-full"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={glyphForWord(answer)} />
          </svg>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-exp text-[17px] font-black">#{round}</span>
          <span className="text-[12px] text-muted">
            {isToday ? '오늘' : formatShortDate(dateForRound(round))}
          </span>
        </div>
        <div className="truncate text-[13px] font-bold">
          {revealed ? `정답 · ${answer}` : '정답 · 진행 중 🤫'}
        </div>
      </div>

      {b && (
        <div className="flex-none text-right">
          <div className="font-exp text-[22px] font-black leading-none" style={{ color: b.color }}>
            {state!.best}
          </div>
          <div className={cx('text-[10px] font-extrabold', solved ? 'text-accent' : 'text-muted')}>
            {solved ? '맞힘 ✓' : '미완성'}
          </div>
        </div>
      )}
    </>
  )

  if (!ready) {
    return <div className="flex h-[76px] items-center gap-[14px] border border-line px-4 opacity-40" />
  }

  return (
    <Link
      href={revealed ? `/result?round=${round}` : isToday ? '/play' : `/play?round=${round}`}
      className="flex items-center gap-[14px] border border-line px-4 py-[14px] text-ink no-underline hover:no-underline"
    >
      {inner}
    </Link>
  )
}
