'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { HowToPlayButton } from '@/components/how-to-play'
import { NicknameForm } from '@/components/nickname-gate'
import { Btn, BtnLink, Shell } from '@/components/ui'
import { band } from '@/lib/band'
import { formatCountdown, formatHeaderDate, msUntilNextRound, todayRound } from '@/lib/rounds'
import { APP_VERSION } from '@/lib/version'
import { getPlayerId, useNickname, useRoundState } from '@/lib/store'

const STEPS = [
  ['01', <>
    <b className="text-ink">그림</b>을 그려 제출하면 정답 단어와의 <b className="text-ink">유사도</b>가 나와요.
  </>],
  ['02', <>더 비슷하게 될 때까지 <b className="text-ink">몇 번이든</b> 다시 그릴 수 있어요.</>],
  ['03', <>감이 오면 <b className="text-ink">단어를 직접</b> 입력해 맞혀도 돼요.</>],
] as const

export default function LandingPage() {
  const [round] = useState(() => todayRound())
  const { state, ready } = useRoundState(round)
  const nick = useNickname()
  const [renaming, setRenaming] = useState(false)
  const today = new Date()

  const played = ready && state.attempts > 0
  const solved = ready && state.solved

  // 저장된 순위는 제출 순간의 값이라, 남이 점수를 내면 금방 낡는다.
  // 리더보드에서 지금 값을 받아 와 결과 화면과 어긋나지 않게 한다.
  const [live, setLive] = useState<{ rank: number; total: number } | null>(null)
  useEffect(() => {
    if (!played) return
    let cancelled = false
    fetch(`/api/leaderboard?round=${round}&playerId=${encodeURIComponent(getPlayerId())}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.me) setLive({ rank: d.me.rank, total: d.total })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [round, played, state.best])

  return (
    // 620px 은 최소 높이다. 정답을 맞히면 왼쪽에 기록 블록이 하나 더 붙는데,
    // 고정 높이로 두면 그만큼이 카드 밖으로 흘러넘친다.
    <Shell panelClassName="lg:max-w-[1080px] lg:flex-row lg:!min-h-[620px]">
      {/* ── 왼쪽(데스크톱) / 전체(모바일) ─────────────────────── */}
      <div className="flex flex-1 flex-col p-7 lg:p-[52px] lg:pr-10">
        <div className="flex items-center justify-between">
          <div className="font-exp text-[22px] font-black tracking-[-.5px]">그맨틀</div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-bold tracking-[2px] text-muted">
              {formatHeaderDate(today)}
            </span>
            <HowToPlayButton />
          </div>
        </div>

        <div className="mt-11 lg:mt-auto">
          <div className="text-[13px] font-bold tracking-[3px] text-accent lg:text-[14px]">
            오늘의 회차
          </div>
          <div className="font-exp text-[104px] font-black leading-[.92] tracking-huge lg:text-[120px] lg:tracking-mega">
            #{round}
          </div>
        </div>

        <p className="pretty mt-[26px] text-[19px] font-semibold leading-[1.4] lg:mt-4 lg:text-[24px]">
          단어 대신 <span className="text-accent">그림</span>으로 맞히는
          <br className="lg:hidden" /> 하루 한 번 퍼즐.
        </p>

        <ol className="mt-[30px] flex flex-col gap-[14px] border-t border-line pt-[18px] lg:hidden">
          {STEPS.map(([n, text]) => (
            <li key={n} className="flex gap-3">
              <span className="text-[14px] font-extrabold text-accent">{n}</span>
              <span className="text-[14px] leading-[1.4] text-muted">{text}</span>
            </li>
          ))}
        </ol>

        <div className="mt-auto pt-6 lg:mt-7 lg:pt-0">
          {played ? (
            <ResumeBlock
              solved={solved}
              best={state.best}
              rank={live?.rank ?? state.bestRank}
              total={live?.total ?? state.total}
            />
          ) : null}

          <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
            <BtnLink
              href={solved ? '/result' : '/play'}
              className="flex w-full flex-col items-start gap-[2px] py-4 lg:w-auto lg:px-8"
            >
              <span>{played ? (solved ? '오늘 결과 보기' : '이어서 그리기') : '오늘의 그림 그리기'}</span>
              <span className="text-[12px] font-bold opacity-80">힌트와 함께 · 매일의 리더보드</span>
            </BtnLink>
            <BtnLink
              href="/rank"
              variant="dark"
              className="flex w-full flex-col items-start gap-[2px] py-4 lg:w-auto lg:px-8"
            >
              <span>
                🏅 랭크 모드 <span className="text-[13px] font-bold opacity-75">(테스팅)</span>
              </span>
              <span className="text-[12px] font-bold opacity-80">카테고리만 · 티어 겨루기</span>
            </BtnLink>
          </div>

          <div className="mt-4 flex items-center gap-5">
            <Link href="/archive" className="text-[13px] font-bold lg:text-[14px]">
              지난 회차 →
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            {nick && (
              <button
                type="button"
                onClick={() => setRenaming(true)}
                className="text-[12px] font-bold text-muted underline-offset-2 hover:underline"
              >
                ✏️ 닉네임 바꾸기 · <b className="text-ink">{nick}</b>
              </button>
            )}
            <span className="font-exp text-[11px] font-bold tabular-nums text-muted opacity-70">
              v{APP_VERSION}
            </span>
          </div>
        </div>
      </div>

      {/* ── 오른쪽(데스크톱 전용) — 오늘의 정답은 비밀 ────────── */}
      <div className="dot-grid-lg relative hidden flex-1 items-center justify-center border-l border-line bg-paper lg:flex">
        <svg
          viewBox="0 0 100 100"
          className="h-[60%] w-[60%]"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M30 55 Q30 30 50 30 Q70 30 70 55 Q70 78 50 78 Q30 78 30 55 M32 40 L26 22 L44 36 M68 40 L74 22 L56 36 M42 52 h4 M54 52 h4 M48 60 l2 4 h-4 z M28 62 h-14 M28 66 h-14 M72 62 h14 M72 66 h14" />
        </svg>
        <span className="absolute bottom-4 text-[12px] font-bold text-muted">오늘의 정답은 비밀 🤫</span>
      </div>
      {renaming && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ background: 'color-mix(in srgb, var(--ink) 35%, transparent)' }}
          role="dialog"
          aria-modal="true"
          aria-label="닉네임 바꾸기"
          onClick={() => setRenaming(false)}
        >
          <div
            className="w-full max-w-[400px] animate-dm-pop border border-line bg-card p-7 shadow-block"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[11px] font-extrabold tracking-[2px] text-accent">닉네임 바꾸기</div>
            <p className="pretty mt-2 text-[14px] leading-[1.5] text-muted">
              리더보드에 표시될 이름이에요. 지금까지의 기록은 그대로 남아요.
            </p>
            <NicknameForm
              initial={nick}
              submitLabel="이 이름으로 바꾸기"
              onSaved={() => setRenaming(false)}
              onCancel={() => setRenaming(false)}
            />
          </div>
        </div>
      )}
    </Shell>
  )
}

/** 이미 시도한 적 있으면 진행 상황을 요약해준다 (시안 8b 축약형). */
function ResumeBlock({
  solved,
  best,
  rank,
  total,
}: {
  solved: boolean
  best: number
  rank: number
  total: number
}) {
  const b = band(best)
  const [left, setLeft] = useState(() => msUntilNextRound())

  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilNextRound()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="mb-4 border border-line p-4 lg:max-w-[420px]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold text-muted">내 최고 유사도</div>
          <div className="flex items-baseline gap-2">
            <span className="font-exp text-[30px] font-black leading-none" style={{ color: b.color }}>
              {best}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-bold text-muted">순위</div>
          <div className="font-exp text-[30px] font-black leading-none">{rank > 0 ? `${rank}등` : '—'}</div>
          {total > 0 && <div className="text-[10px] font-bold text-muted">{total}명 중</div>}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="text-[12px] font-bold text-muted">
          {solved ? '오늘의 단어를 맞혔어요 ✓' : '다음 그림까지'}
        </span>
        <span className="font-exp text-[16px] font-black tracking-[1px]">{formatCountdown(left)}</span>
      </div>
      {solved && (
        <BtnLink href="/result" variant="dark" size="sm" className="mt-3 block w-full">
          정답 · 리더보드 보기
        </BtnLink>
      )}
    </div>
  )
}
