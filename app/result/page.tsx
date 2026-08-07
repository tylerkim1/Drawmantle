'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'

import { AttemptGrid } from '@/components/attempt-gallery'
import { GalleryDialog } from '@/components/gallery-dialog'
import { GridTile, ListRow, PodiumRow } from '@/components/leaderboard'
import { ShareCard } from '@/components/share-card'
import { Btn, BtnLink, SectionLabel } from '@/components/ui'
import { topPercent } from '@/lib/band'
import { sketchHintForRound } from '@/lib/hint-sketches'
import type { Entry } from '@/lib/leaderboard'
import type { Leaderboard } from '@/lib/leaderboard-store'
import { answerForRound, formatShortDate, dateForRound, todayRound } from '@/lib/rounds'
import { getPlayerId, revealRound, useNickname, useRoundState } from '@/lib/store'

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

  const { state, ready, update } = useRoundState(round)
  const isPast = round < today
  /**
   * 정답은 **맞히거나, 내가 직접 열어보거나** 둘 중 하나로만 공개된다.
   * 지난 회차라고 저절로 보여주면 나중에 그 회차를 풀어 볼 기회가 사라진다.
   */
  const revealed = state.solved || !!state.revealed

  const nick = useNickname()

  // 공용 리더보드를 서버에서 가져온다. 남의 진짜 그림(thumbs)은 정답을 맞힌 뒤
  // (또는 지난 회차)에만 함께 받아 정답 유출을 막는다.
  const [lb, setLb] = useState<Leaderboard | null>(null)
  useEffect(() => {
    let cancelled = false
    const pid = getPlayerId()
    const url =
      `/api/leaderboard?round=${round}&playerId=${encodeURIComponent(pid)}` +
      (revealed ? '&thumbs=1' : '')
    fetch(url)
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
  }, [round, state.best, revealed])

  const rows: Entry[] = useMemo(() => {
    if (!lb) return []
    const mine = new Set(lb.myReactions ?? [])
    const toEntry = (e: {
      rank: number
      id?: string
      nick: string
      score: number
      me: boolean
      thumb?: string
      attempt?: number
      solved?: boolean
      like?: number
      wow?: number
    }): Entry => {
      // 내 그림도 남들과 같은 기준 — 마지막에 그린 그림을 건다(예전 기록은 최고점 그림).
      const thumb = e.me ? (state.lastThumb ?? state.thumb) : e.thumb
      const id = e.id ?? ''
      return {
        rank: e.rank,
        id,
        nick: e.me ? nick || e.nick : e.nick,
        score: e.score,
        d: '',
        me: e.me,
        thumb,
        hidden: !e.me && !thumb,
        attempt: e.attempt,
        // 당일에 맞힌 것만 '맞힘 ✓' 이다. 내 화면에서만 배지가 붙으면
        // 남들이 보는 리더보드와 어긋난다.
        solved: e.solved,
        like: e.like,
        wow: e.wow,
        myLike: mine.has(`${id}:like`),
        myWow: mine.has(`${id}:wow`),
      }
    }
    const list = lb.entries.map(toEntry)
    // 내가 상위 목록 밖이면(참여자가 아주 많을 때) 내 줄을 따로 덧붙인다.
    if (lb.me && !list.some((r) => r.me)) {
      list.push(toEntry({ ...lb.me, me: true }))
    }
    return list
  }, [lb, nick, state.thumb, state.lastThumb, state.solved])

  // 그림을 누르면 그 사람의 이번 회차 그림 전체를 본다.
  const [gallery, setGallery] = useState<{ id: string; nick: string; me: boolean } | null>(null)
  const openGallery = (entry: Entry) => {
    if (entry.id) setGallery({ id: entry.id, nick: entry.nick, me: entry.me })
  }

  /* ── 반응(👍/😲) — 낙관적 갱신 후 서버 기록 ─────────────── */
  const onReact = useMemo(() => {
    return (entry: Entry, type: 'like' | 'wow') => {
      if (!entry.id || entry.me || entry.hidden) return
      // 이미 누른 반응이면 취소 — 화면을 먼저 바꾸고 서버에 알린다.
      const undo = type === 'like' ? !!entry.myLike : !!entry.myWow
      const field = `${entry.id}:${type}`
      setLb((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          myReactions: undo
            ? (prev.myReactions ?? []).filter((f) => f !== field)
            : [...(prev.myReactions ?? []), field],
          entries: prev.entries.map((e) =>
            e.id === entry.id ? { ...e, [type]: Math.max(0, (e[type] ?? 0) + (undo ? -1 : 1)) } : e,
          ),
        }
      })
      fetch('/api/react', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ round, playerId: getPlayerId(), target: entry.id, type }),
      }).catch(() => {})
    }
  }, [round])

  const myRank = rows.find((r) => r.me)?.rank ?? lb?.me?.rank ?? 0
  const total = lb?.total ?? 0
  /**
   * 이 회차 기록이 순위에 들어가지 않는 두 경우 —
   * 1) 연습으로만 그렸다: 신원을 안 보내므로 서버 리더보드에 내가 없다.
   * 2) 당일에 못 맞혔다: 그날 남긴 점수는 리더보드에 있지만, 정답은 며칠 뒤
   *    연습으로 맞힌 것이다. 그 회차를 완주한 게 아니므로 등수를 앞세우지 않는다.
   * 어느 쪽이든 0등·엉뚱한 등수로 보여주면 오해를 부른다.
   */
  const onBoard = lb !== null && (!!lb.me || rows.some((r) => r.me))
  const solvedOnDay = !!lb?.me?.solved
  const lateSolve = onBoard && state.solved && !solvedOnDay
  const notRanked = lb !== null && state.attempts > 0 && (!onBoard || lateSolve)
  const top3 = rows.slice(0, 3)

  // 처음엔 일부만 그리고 "더 보기". 내 순위는 항상 포함시킨다.
  const [limit, setLimit] = useState(() => Math.max(60, myRank + 6))
  const rest = rows.slice(3, Math.max(limit, myRank + 6))
  // 실제로 불러온 행 기준으로 "더 보기" 개수를 계산한다(과대 표기 방지).
  const remaining = Math.max(0, rows.length - 3 - rest.length)

  const myRowRef = useRef<HTMLDivElement>(null)
  const myTileRef = useRef<HTMLDivElement>(null)
  const scrollToMe = () => {
    const el = window.matchMedia('(min-width: 1024px)').matches ? myTileRef.current : myRowRef.current
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  if (!ready) {
    return <div className="min-h-[100dvh] bg-board" />
  }

  // 정답은 맞힌 뒤(또는 지난 회차)에만 공개한다. 리더보드는 정답을 노출하지
  // 않으므로(남의 그림은 점수 기반 플레이스홀더) 맞히기 전에도 보여준다.
  const answer = revealed ? answerForRound(round) : null
  const played = state.attempts > 0

  return (
    <div className="flex min-h-[100dvh] justify-center bg-board lg:items-start lg:p-10">
      <div className="flex w-full max-w-[430px] flex-col bg-card lg:max-w-[1080px] lg:border lg:border-line lg:shadow-block">
        {/* ══ 헤더 — 정답은 맞힌 뒤에만 공개 ═══════════════════ */}
        <header className="flex-none border-b border-line bg-accent px-6 py-6 text-white lg:flex lg:items-end lg:justify-between lg:px-8 lg:py-7">
          <div>
            <div className="text-[12px] font-extrabold tracking-[3px] opacity-85">
              #{round} · {revealed ? '정답 공개' : '리더보드'}
              {isPast && <span className="ml-2 opacity-70">{formatShortDate(dateForRound(round))}</span>}
            </div>
            {revealed ? (
              <h1 className="mt-1 font-exp text-[44px] font-black leading-none lg:text-[52px]">{answer}</h1>
            ) : (
              <h1 className="mt-1 font-exp text-[30px] font-black leading-none lg:text-[38px]">
                정답 미공개
              </h1>
            )}
          </div>

          {played ? (
            <>
              {/* 모바일 — 390px 에서 단어가 잘리지 않도록 두 줄로 끊는다 */}
              <div className="mt-3 flex flex-col gap-[2px] text-[13px] font-bold lg:hidden">
                <span className="whitespace-nowrap">
                  내 기록 <b className="text-[16px]">{state.best}점</b>
                </span>
                <span className="whitespace-nowrap opacity-90">
                  {notRanked
                    ? `${lateSolve ? '당일 미완성' : '연습'} · 순위 미포함 · ${state.attempts}번 시도`
                    : `${total}명 중 ${myRank}등 · 상위 ${topPercent(myRank, total)}% · ${state.attempts}번 시도`}
                </span>
              </div>

              {/* 데스크톱 — D·4 헤더 지표 3개 */}
              <div className="hidden lg:flex lg:gap-6 lg:text-right">
                <div>
                  <div className="text-[11px] font-bold opacity-80">내 최고</div>
                  <div className="font-exp text-[34px] font-black leading-none">{state.best}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold opacity-80">순위</div>
                  {notRanked ? (
                    <>
                      <div className="font-exp text-[22px] font-black leading-none">미포함</div>
                      <div className="text-[11px] font-extrabold">
                        {lateSolve ? '당일 미완성' : '연습 기록'}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-exp text-[34px] font-black leading-none">{myRank}등</div>
                      <div className="text-[11px] font-extrabold">상위 {topPercent(myRank, total)}%</div>
                    </>
                  )}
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

        {!revealed && (
          <div className="flex flex-none flex-col gap-2 border-b border-line bg-hl px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] font-bold leading-[1.5] text-ink">
              단어를 맞히면 정답과 다른 사람의 그림이 공개돼요.
              {isPast && ' 지금 풀어봐도 되고, 정답만 열어봐도 돼요.'}
            </p>
            <div className="flex flex-none gap-2">
              <BtnLink href={isPast ? `/play?round=${round}` : '/play'} size="sm">
                {isPast ? '이 회차 그려보기' : played ? '이어서 그리기' : '오늘의 그림 그리기'}
              </BtnLink>
              {/* 오늘 회차에는 정답 보기가 없다 — 맞혀야 열린다. */}
              {isPast && (
                <Btn
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (confirm(`#${round} 정답을 열어볼까요? 다시 숨길 수 없어요.`)) {
                      revealRound(round)
                      update((prev) => ({ ...prev, revealed: true }))
                    }
                  }}
                >
                  정답 보기
                </Btn>
              )}
            </div>
          </div>
        )}

        <div className="flex-1">
          {rows.length === 0 ? (
            <div className="px-6 py-16 text-center text-[14px] leading-[1.6] text-muted">
              {lb === null
                ? '리더보드 불러오는 중…'
                : '아직 참여한 사람이 없어요.'}
            </div>
          ) : (
          <>
          {/* ══ 모바일 · 시상대 + 리스트 (6a) ═══════════════ */}
          <div className="lg:hidden">
            <SectionLabel className="px-5 pb-2 pt-[18px]">오늘의 TOP 3</SectionLabel>
            <div className="flex flex-col gap-[10px] px-5">
              {top3.map((e) => (
                <PodiumRow key={e.rank} entry={e} onReact={onReact} onOpenGallery={openGallery} />
              ))}
            </div>

            <SectionLabel className="px-5 pb-2 pt-[18px]">4위부터</SectionLabel>
            <div className="flex flex-col gap-[6px] px-5 pb-5">
              {rest.map((e) => (
                <ListRow
                  key={e.rank}
                  entry={e}
                  onReact={onReact}
                  onOpenGallery={openGallery}
                  ref={e.me ? myRowRef : undefined}
                />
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
                <GridTile
                  key={e.rank}
                  entry={e}
                  onReact={onReact}
                  onOpenGallery={openGallery}
                  ref={e.me ? myTileRef : undefined}
                />
              ))}
            </div>
            {remaining > 0 && (
              <div className="px-8 pb-7 text-center">
                <Btn variant="ghost" size="sm" onClick={() => setLimit((n) => n + 100)}>
                  … 총 {total}개 중 {3 + rest.length}개 표시 · 더 보기
                </Btn>
              </div>
            )}
          </div>

          </>
          )}

          {/* ══ 이번 회차 내 그림들 ══════════════════════════ */}
          {played && state.history.length > 0 && (
            <div className="border-t border-line px-5 py-7 lg:px-8">
              <SectionLabel className="mb-3">
                이번 회차 내 그림 · {state.history.length}번 시도 · 유사도 높은 순
              </SectionLabel>
              {notRanked && (
                <p className="mb-3 border border-dashed border-line bg-field px-3 py-2 text-[12px] font-bold text-muted">
                  {lateSolve
                    ? '그날 안에 맞히지 못한 회차예요 — 그때 남긴 점수는 리더보드에 그대로 있지만, 나중에 맞힌 건 순위에 포함되지 않아요.'
                    : '연습으로 그린 그림이에요 — 리더보드에 올라가지 않아 순위에 포함되지 않아요.'}
                </p>
              )}
              <AttemptGrid history={state.history} practice={!onBoard} />
            </div>
          )}

          {/* ══ AI 그림 — 힌트 품질을 정답 공개 후 확인하는 자리 ══ */}
          {revealed && sketchHintForRound(round) && (
            <div className="border-t border-line px-5 py-7 lg:px-8">
              <SectionLabel className="mb-3">AI가 그린 이 회차 정답</SectionLabel>
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sketchHintForRound(round)!.src}
                  alt="AI가 그린 정답 그림"
                  className="h-[120px] w-[120px] border border-line bg-white object-contain"
                />
                <p className="pretty max-w-[260px] text-[13px] leading-[1.5] text-muted">
                  힌트로 쓰이는 그림이에요. SketchCLIP은 이 그림의 유사도를{' '}
                  <b className="text-ink">{sketchHintForRound(round)!.score}</b>로 봤어요.
                </p>
              </div>
            </div>
          )}

          {/* ══ 공유 카드 — 내 그림 자랑 (맞힌 뒤에만) ═══════ */}
          {played && revealed && (
            <div className="border-t border-line px-5 py-7 lg:px-8">
              <SectionLabel className="mb-3">내 그림 자랑하기</SectionLabel>
              <div className="lg:max-w-[380px]">
                <ShareCard
                  data={{
                    round,
                    score: state.best,
                    rank: myRank,
                    total,
                    thumb: state.lastThumb ?? state.thumb,
                    answer: answer ?? undefined,
                    practice: notRanked,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* ══ 하단 바 ═════════════════════════════════════ */}
        <div className="sticky bottom-0 flex flex-none items-center gap-3 border-t border-line bg-card px-5 py-3">
          {/* 지난 회차를 보고 있으면 오늘로 돌아갈 길이 반드시 있어야 한다 —
              예전에는 시도 기록이 있으면 이 줄이 통째로 '내 그림으로 이동'이 되어
              그 회차에 갇혔다. */}
          {isPast ? (
            <BtnLink href="/play" size="sm" className="flex-1">
              오늘 회차 그리기 →
            </BtnLink>
          ) : played ? (
            <Btn variant="dark" size="sm" className="flex-1" onClick={scrollToMe}>
              ↓ 내 그림({myRank}등)으로 이동
            </Btn>
          ) : (
            <BtnLink href="/play" size="sm" className="flex-1">
              오늘의 그림 그리기
            </BtnLink>
          )}
          <Link href="/" className="flex-none text-[13px] font-bold">
            🏠 홈
          </Link>
          <Link href="/rank" className="flex-none text-[13px] font-bold">
            🏅 랭크
          </Link>
          <Link href="/archive" className="flex-none text-[13px] font-bold">
            지난 회차 →
          </Link>
        </div>
      </div>

      {gallery && (
        <GalleryDialog
          round={round}
          targetId={gallery.id}
          nick={gallery.nick}
          fallback={
            gallery.me
              ? state.history
                  .filter((h) => h.thumb)
                  .map((h) => ({ thumb: h.thumb as string, score: h.score }))
              : undefined
          }
          onClose={() => setGallery(null)}
        />
      )}
    </div>
  )
}
