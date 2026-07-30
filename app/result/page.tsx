'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'

import { GridTile, ListRow, PodiumRow } from '@/components/leaderboard'
import { ShareCard } from '@/components/share-card'
import { ThemeToggle } from '@/components/theme-provider'
import { Btn, BtnLink, SectionLabel } from '@/components/ui'
import { band, topPercent } from '@/lib/band'
import type { Entry } from '@/lib/leaderboard'
import type { Leaderboard } from '@/lib/leaderboard-store'
import { answerForRound, formatShortDate, dateForRound, todayRound } from '@/lib/rounds'
import { sketchForScore } from '@/lib/sketches'
import { getPlayerId, useNickname, useRoundState } from '@/lib/store'

export default function ResultPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-board" />}>
      <ResultInner />
    </Suspense>
  )
}

function ResultInner() {
  const params = useSearchParams()
  const [today] = useState(() => todayRound())
  const qs = Number(params.get('round'))
  const round = Number.isFinite(qs) && qs > 0 ? qs : today

  const { state, ready } = useRoundState(round)
  const isPast = round < today
  const revealed = isPast || state.solved

  const nick = useNickname()

  // 공용 리더보드를 서버에서 가져온다. 내 최고점이 바뀌면 다시 불러온다.
  const [lb, setLb] = useState<Leaderboard | null>(null)
  useEffect(() => {
    let cancelled = false
    const pid = getPlayerId()
    fetch(`/api/leaderboard?round=${round}&playerId=${encodeURIComponent(pid)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Leaderboard>) : null))
      .then((d) => {
        if (!cancelled) setLb(d ?? { total: 0, entries: [], me: null })
      })
      .catch(() => {
        if (!cancelled) setLb({ total: 0, entries: [], me: null })
      })
    return () => {
      cancelled = true
    }
  }, [round, state.best])

  const rows: Entry[] = useMemo(() => {
    if (!lb) return []
    const list: Entry[] = lb.entries.map((e) => ({
      rank: e.rank,
      nick: e.me ? nick || e.nick : e.nick,
      score: e.score,
      d: sketchForScore(e.score),
      me: e.me,
      thumb: e.me ? state.thumb : undefined,
    }))
    // 내가 상위 목록 밖이면(참여자가 아주 많을 때) 내 줄을 따로 덧붙인다.
    if (lb.me && !list.some((r) => r.me)) {
      list.push({
        rank: lb.me.rank,
        nick: nick || lb.me.nick,
        score: lb.me.score,
        d: sketchForScore(lb.me.score),
        me: true,
        thumb: state.thumb,
      })
    }
    return list
  }, [lb, nick, state.thumb])

  const myRank = rows.find((r) => r.me)?.rank ?? lb?.me?.rank ?? 0
  const total = lb?.total ?? 0
  const top3 = rows.slice(0, 3)

  // 수백 개 대응 — 처음엔 일부만 그리고 "더 보기". 내 순위는 항상 포함시킨다.
  const [limit, setLimit] = useState(() => Math.max(60, myRank + 6))
  const rest = rows.slice(3, Math.max(limit, myRank + 6))
  const remaining = total - 3 - rest.length

  const myRowRef = useRef<HTMLDivElement>(null)
  const myTileRef = useRef<HTMLDivElement>(null)
  const scrollToMe = () => {
    const el = window.matchMedia('(min-width: 1024px)').matches ? myTileRef.current : myRowRef.current
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  if (!ready) {
    return <div className="min-h-[100dvh] bg-board" />
  }

  /* ── 아직 못 맞힌 오늘 회차 — 정답은 끝까지 숨긴다 ─────── */
  if (!revealed) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-board p-6">
        <div className="w-full max-w-[430px] border border-line bg-card p-8 text-center shadow-block">
          <div className="text-[40px]">🤫</div>
          <h1 className="mt-3 font-exp text-[22px] font-black leading-[1.25]">
            아직 오늘의 단어를
            <br />
            맞히지 않았어요
          </h1>
          <p className="pretty mt-3 text-[14px] leading-[1.5] text-muted">
            정답과 리더보드는 단어를 맞힌 뒤에 열려요. 유사도를 더 올려볼까요?
          </p>
          {state.best > 0 && (
            <div className="mt-5 border border-line px-4 py-3 text-[14px] font-bold">
              내 최고 유사도{' '}
              <span style={{ color: band(state.best).color }}>
                {state.best} · {band(state.best).icon} {band(state.best).label}
              </span>
            </div>
          )}
          <BtnLink href="/play" className="mt-5 block w-full">
            {state.attempts > 0 ? '이어서 그리기' : '오늘의 그림 그리기'}
          </BtnLink>
          <BtnLink href="/archive" variant="ghost" size="sm" className="mt-3 block w-full">
            지난 회차 보기
          </BtnLink>
        </div>
      </div>
    )
  }

  const answer = answerForRound(round)
  const played = state.attempts > 0
  const b = band(state.best)

  return (
    <div className="flex min-h-[100dvh] justify-center bg-board lg:items-start lg:p-10">
      <div className="flex w-full max-w-[430px] flex-col bg-card lg:max-w-[1080px] lg:border lg:border-line lg:shadow-block">
        {/* ══ 헤더 — 정답 공개 ═══════════════════════════════ */}
        <header className="flex-none border-b border-line bg-accent px-6 py-6 text-white lg:flex lg:items-end lg:justify-between lg:px-8 lg:py-7">
          <div>
            <div className="text-[12px] font-extrabold tracking-[3px] opacity-85">
              #{round} · 정답 공개
              {isPast && <span className="ml-2 opacity-70">{formatShortDate(dateForRound(round))}</span>}
            </div>
            <h1 className="mt-1 font-exp text-[44px] font-black leading-none lg:text-[52px]">{answer}</h1>
          </div>

          {played ? (
            <>
              {/* 모바일 — 390px 에서 단어가 잘리지 않도록 두 줄로 끊는다 */}
              <div className="mt-3 flex flex-col gap-[2px] text-[13px] font-bold lg:hidden">
                <span className="whitespace-nowrap">
                  내 기록 <b className="text-[16px]">{state.best}점</b> · {b.icon} {b.label}
                </span>
                <span className="whitespace-nowrap opacity-90">
                  {total}명 중 {myRank}등 · 상위 {topPercent(myRank, total)}% · {state.attempts}번 시도
                </span>
              </div>

              {/* 데스크톱 — D·4 헤더 지표 3개 */}
              <div className="hidden lg:flex lg:gap-6 lg:text-right">
                <div>
                  <div className="text-[11px] font-bold opacity-80">내 최고</div>
                  <div className="font-exp text-[34px] font-black leading-none">{state.best}</div>
                  <div className="text-[11px] font-extrabold">
                    {b.icon} {b.label}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold opacity-80">순위</div>
                  <div className="font-exp text-[34px] font-black leading-none">{myRank}등</div>
                  <div className="text-[11px] font-extrabold">상위 {topPercent(myRank, total)}%</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold opacity-80">참여</div>
                  <div className="font-exp text-[34px] font-black leading-none">{total}</div>
                  <div className="text-[11px] font-extrabold">{state.attempts}번 시도</div>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-3 text-[13px] font-bold lg:mt-0">이 회차는 참여하지 않았어요</div>
          )}
        </header>

        <div className="flex-1">
          {rows.length === 0 ? (
            <div className="px-6 py-16 text-center text-[14px] leading-[1.6] text-muted">
              {lb === null
                ? '리더보드 불러오는 중…'
                : '아직 참여한 사람이 없어요. 첫 참여자가 되어보세요!'}
            </div>
          ) : (
          <>
          {/* ══ 모바일 · 시상대 + 리스트 (6a) ═══════════════ */}
          <div className="lg:hidden">
            <SectionLabel className="px-5 pb-2 pt-[18px]">오늘의 TOP 3</SectionLabel>
            <div className="flex flex-col gap-[10px] px-5">
              {top3.map((e) => (
                <PodiumRow key={e.rank} entry={e} />
              ))}
            </div>

            <SectionLabel className="px-5 pb-2 pt-[18px]">4위부터</SectionLabel>
            <div className="flex flex-col gap-[6px] px-5 pb-5">
              {rest.map((e) => (
                <ListRow key={e.rank} entry={e} ref={e.me ? myRowRef : undefined} />
              ))}
              {remaining > 0 && (
                <Btn variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setLimit((n) => n + 100)}>
                  … 나머지 {remaining}명 더 보기
                </Btn>
              )}
            </div>
          </div>

          {/* ══ 데스크톱 · 5열 갤러리 (D·4) ═════════════════ */}
          <div className="hidden lg:block">
            <div className="grid grid-cols-5 gap-3 p-8">
              {rows.slice(0, Math.max(limit, myRank + 6)).map((e) => (
                <GridTile key={e.rank} entry={e} ref={e.me ? myTileRef : undefined} />
              ))}
            </div>
            {remaining > 0 && (
              <div className="px-8 pb-7 text-center">
                <Btn variant="ghost" size="sm" onClick={() => setLimit((n) => n + 100)}>
                  … 총 {total}개 중 {3 + rest.length}개 표시 · 더 보기
                </Btn>
              </div>
            )}
            <p className="px-8 pb-6 text-center text-[13px] text-muted">
              내 그림은 빨간 테두리로 항상 강조돼요
            </p>
          </div>

          </>
          )}

          {/* ══ 공유 카드 (07) ══════════════════════════════ */}
          {played && (
            <div className="border-t border-line px-5 py-7 lg:px-8">
              <SectionLabel className="mb-3">스포일러 없이 자랑하기</SectionLabel>
              <div className="lg:max-w-[380px]">
                <ShareCard
                  data={{
                    round,
                    score: state.best,
                    rank: myRank,
                    total,
                    trail: state.history.map((h) => h.score),
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* ══ 하단 바 ═════════════════════════════════════ */}
        <div className="sticky bottom-0 flex flex-none items-center gap-3 border-t border-line bg-card px-5 py-3">
          {played ? (
            <Btn variant="dark" size="sm" className="flex-1" onClick={scrollToMe}>
              ↓ 내 그림({myRank}등)으로 이동
            </Btn>
          ) : (
            <BtnLink href="/play" size="sm" className="flex-1">
              오늘의 그림 그리기
            </BtnLink>
          )}
          <Link href="/archive" className="flex-none text-[13px] font-bold">
            지난 회차 →
          </Link>
          <ThemeToggle compact />
        </div>
      </div>
    </div>
  )
}
