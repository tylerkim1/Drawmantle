'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'

import {
  DrawCanvas,
  type DrawCanvasHandle,
  type PenWidth,
  type Stroke,
  type Tool,
} from '@/components/draw-canvas'
import { AttemptDialog } from '@/components/attempt-gallery'
import { DrawTools } from '@/components/draw-tools'
import {
  AlreadyPlayedScreen,
  DrawSidePanel,
  EmptyCanvasDialog,
  FeedbackPanel,
  GuessPanel,
  LoadingPanel,
} from '@/components/play-panels'
import { NicknameGate } from '@/components/nickname-gate'
import { useTheme } from '@/components/theme-provider'
import { Btn, HomeLink } from '@/components/ui'
import { cx } from '@/lib/cx'
import type { GuessResponse, ScoreResponse } from '@/lib/features'
import { RANK_HINT_UNLOCK, RANK_SKETCH_UNLOCK } from '@/lib/rank'
import { rankCategoryForRound } from '@/lib/rank-words'
import { GUESS_LIMIT, hintsForRound, todayRound } from '@/lib/rounds'
import { applyAttempt, getNickname, getPlayerId, useRoundState, type Mode } from '@/lib/store'

type Phase = 'draw' | 'submitting' | 'feedback' | 'guess'

export function PlayInner({ mode = 'normal', round: requested }: { mode?: Mode; round?: number }) {
  const router = useRouter()
  const { theme } = useTheme()
  const isRank = mode === 'rank'
  const [today] = useState(() => todayRound())
  // 지난 회차도 열 수 있다. 앞으로의 회차는 막는다.
  const round = requested && requested >= 1 && requested < today ? requested : today
  /**
   * 지난 회차는 **연습**이다 — 이미 정답이 공개됐을 수 있어 리더보드에 올리면
   * 공정하지 않다. 그래서 서버에 신원을 보내지 않고, 기록은 내 브라우저에만 남는다.
   */
  const practice = round !== today
  const { state, ready, update } = useRoundState(round, mode)

  // 순위는 제출 시점에 저장해 둔 값(다른 사람이 내면 금방 낡는다) 대신
  // 공용 리더보드에서 현재 값을 받아 보여준다. 랭크 모드엔 공개 리더보드가 없다.
  const [live, setLive] = useState<{ rank: number; total: number } | null>(null)
  useEffect(() => {
    if (isRank || practice || !ready || state.best <= 0) return
    fetch(`/api/leaderboard?round=${round}&playerId=${encodeURIComponent(getPlayerId())}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.me) setLive({ rank: d.me.rank, total: d.total })
      })
      .catch(() => {})
  }, [round, ready, state.best, isRank, practice])

  const strokesRef = useRef<Stroke[]>([])
  const canvasRef = useRef<DrawCanvasHandle>(null)

  const [tool, setTool] = useState<Tool>('pen')
  const [width, setWidth] = useState<PenWidth>(2)
  const [strokeCount, setStrokeCount] = useState(0)

  const [phase, setPhase] = useState<Phase>('draw')
  const [result, setResult] = useState<{
    score: number
    prev: number | null
    rank: number
    total: number
  } | null>(null)
  const [thumb, setThumb] = useState<string | undefined>()
  const [showEmpty, setShowEmpty] = useState(false)
  const [showAttempts, setShowAttempts] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [guess, setGuess] = useState('')
  const [guessBusy, setGuessBusy] = useState(false)
  const [wrong, setWrong] = useState<{ word: string; near: boolean } | null>(null)

  /* ── 제출 → 목업 유사도 API ─────────────────────────────── */
  const submit = useCallback(async () => {
    const api = canvasRef.current
    if (!api || api.isEmpty()) {
      setShowEmpty(true)
      return
    }

    const features = api.features()
    const image = api.modelImage()
    const shot = api.thumbnail(240)
    // 리더보드 저장용 — 작게 만들어 용량/응답을 가볍게 유지한다.
    const storeThumb = api.thumbnail(120)
    const prev = state.history.length ? state.history[state.history.length - 1].score : null

    setError(null)
    setThumb(shot)
    setPhase('submitting')

    try {
      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          round,
          attempt: state.attempts + 1,
          features,
          image,
          ...(practice ? {} : { playerId: getPlayerId(), nick: getNickname() }),
          thumb: storeThumb,
          mode,
        }),
      })
      if (res.status === 429) {
        setError('지금 채점이 밀려 있어요. 조금 뒤에 다시 제출해 주세요.')
        setPhase('draw')
        return
      }
      if (!res.ok) throw new Error(`score ${res.status}`)
      const data = (await res.json()) as ScoreResponse

      update((p) => applyAttempt(p, data, shot))
      setResult({ ...data, prev })
      setPhase('feedback')
    } catch {
      setError('유사도를 가져오지 못했어요. 잠시 후 다시 제출해 주세요.')
      setPhase('draw')
    }
  }, [round, state.attempts, state.history, update, mode, practice])

  /* ── 단축키 — 캔버스를 만질 수 있는 동안, 입력창엔 양보 ──── */
  useEffect(() => {
    // 피드백을 보는 중에도 캔버스는 살아 있다(데스크톱). 마우스로 고치는 게
    // 되는데 단축키만 막히면 안 되니 draw·feedback 둘 다에서 듣는다.
    if (phase !== 'draw' && phase !== 'feedback') return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      // 다이얼로그(도움말·시도 기록)가 떠 있으면 뒤의 캔버스를 건드리지 않는다.
      if (document.querySelector('[role="dialog"]')) return
      // 한글 입력기가 켜져 있으면 e.key 가 'ㅋ'·'Process' 로 와서 못 알아본다.
      // 물리 키 위치인 e.code 를 먼저 보고, 없을 때만 e.key 로 떨어진다.
      const key = e.code === 'KeyZ' || e.code === 'KeyC' ? e.code[3].toLowerCase() : e.key.toLowerCase()
      if (key !== 'z' && key !== 'c') return
      e.preventDefault()
      if (key === 'z') canvasRef.current?.undo()
      else canvasRef.current?.clear()
      // 캔버스를 고치기 시작한 것이므로 오른쪽 패널도 그리기로 되돌린다.
      setPhase('draw')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  /* ── 단어 힌트 열람 — 연 것은 회차 동안 계속 보인다 ─────── */
  const openHint = useCallback(
    (index: number) => {
      update((p) => ({ ...p, hintsOpened: [...new Set([...(p.hintsOpened ?? []), index])] }))
    },
    [update],
  )

  /* ── 랭크 힌트 — 글자 수 20회 · AI 그림 40회 뒤에만 ──────── */
  const openRankHint = useCallback(
    (kind: 'letters' | 'sketch') => {
      const name = kind === 'sketch' ? 'AI 그림' : '글자 수'
      const cost = kind === 'sketch' ? '추가로 25%' : '40%'
      const warning = practice
        ? `${name} 힌트를 열까요?`
        : `${name} 힌트를 열까요?
열고 맞히면 오늘 성적이 ${cost} 깎여요.`
      if (!window.confirm(warning)) return
      if (!practice) {
        // 열람 사실을 서버에 남긴다 — 이게 벌점의 근거다. 실패해도 UI는 연다
        // (성적에 이득이 아니라 손해라 악용 여지가 없다).
        fetch('/api/rank-hint', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ round, playerId: getPlayerId(), kind }),
        }).catch(() => {})
      }
      const index = kind === 'sketch' ? 3 : 1
      update((p) => ({ ...p, hintsOpened: [...new Set([...(p.hintsOpened ?? []), index])] }))
    },
    [practice, round, update],
  )

  /* ── 단어 맞히기 — 하루 GUESS_LIMIT회 제한 ──────────────── */
  const guessesLeft = Math.max(0, GUESS_LIMIT - (state.guesses ?? 0))

  const submitGuess = useCallback(async () => {
    const word = guess.trim()
    if (!word || guessBusy || guessesLeft <= 0) return

    setGuessBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/guess', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          round,
          word,
          ...(practice ? {} : { playerId: getPlayerId(), nick: getNickname() }),
          mode,
        }),
      })
      if (!res.ok) throw new Error(`guess ${res.status}`)
      const data = (await res.json()) as GuessResponse

      if (data.correct) {
        update((p) => ({ ...p, solved: true, guesses: (p.guesses ?? 0) + 1 }))
        router.push(isRank ? (practice ? '/rank/archive' : '/rank') : `/result?round=${round}`)
        return
      }
      update((p) => ({ ...p, guesses: (p.guesses ?? 0) + 1 }))
      setWrong({ word, near: data.near })
      setGuess('')
    } catch {
      setError('판정에 실패했어요. 다시 시도해 주세요.')
    } finally {
      setGuessBusy(false)
    }
  }, [guess, guessBusy, guessesLeft, round, router, update, mode, isRank, practice])

  /* ── 이미 오늘의 단어를 맞힌 경우 (8b) ──────────────────── */
  if (ready && state.solved) {
    return (
      <div className="flex min-h-[100dvh] justify-center bg-board lg:items-center lg:p-10">
        <div className="flex w-full max-w-[430px] flex-col bg-card lg:min-h-0 lg:border lg:border-line lg:shadow-block">
          <header className="flex flex-none items-center justify-between border-b border-line px-5 py-4">
            <Link href="/" className="font-exp text-[20px] font-black text-ink no-underline hover:no-underline">
              그맨틀
            </Link>
          </header>
          <AlreadyPlayedScreen
            best={state.best}
            rank={live?.rank ?? state.bestRank}
            round={round}
            isRank={isRank}
            practice={practice}
          />
        </div>
      </div>
    )
  }

  const panelOpen = phase !== 'draw'
  const attemptNo = state.attempts

  return (
    <div className="flex min-h-[100dvh] justify-center bg-board lg:items-center lg:p-10">
      <div className="flex w-full max-w-[430px] flex-col lg:max-w-[1090px] lg:flex-row lg:items-stretch lg:gap-[30px]">
        {/* ══ 드로잉 판 ══════════════════════════════════════ */}
        <div className="flex min-h-[100dvh] w-full flex-col bg-card lg:min-h-0 lg:h-[600px] lg:w-[640px] lg:flex-none lg:flex-row lg:border lg:border-line lg:shadow-block">
          {/* 데스크톱 좌측 도구 레일 (D·2) */}
          <div className="hidden lg:block">
            <DrawTools
              orientation="column"
              tool={tool}
              width={width}
              onTool={setTool}
              onWidth={setWidth}
              canUndo={strokeCount > 0}
              onUndo={() => canvasRef.current?.undo()}
              onClear={() => canvasRef.current?.clear()}
            />
          </div>

          <div className="flex flex-1 flex-col lg:p-5">
            {/* 상단 바 */}
            <header
              className={cx(
                'flex flex-none items-center justify-between gap-2 border-b border-line px-5 py-3 text-white lg:mb-3 lg:border lg:border-line lg:px-4',
                practice ? 'bg-warm' : isRank ? 'bg-ink' : 'bg-cold',
              )}
            >
              <Link
                href="/"
                className="font-exp text-[18px] font-black text-white no-underline hover:text-white hover:no-underline"
              >
                {practice ? (isRank ? '📅 랭크 연습' : '📅 지난 회차') : isRank ? '🏅 랭크' : '✏️ 그리기'}{' '}
                <span className="opacity-75">#{round}</span>
              </Link>
              <div className="flex items-center gap-3 text-[12px] font-bold">
                <span>시도 {attemptNo}</span>
                <span>
                  내 최고 <b>{state.best || '—'}</b>
                </span>
                {/* 그리다가 나갈 길 — 제목 링크만으로는 눈에 띄지 않는다. */}
                <HomeLink className="border-white/60 text-white hover:text-white" />
              </div>
            </header>

            {/* 카테고리는 두 모드 모두 공개. 랭크는 글자 수·초성만 없다. */}
            <div className="flex flex-none items-center justify-center gap-2 border-b border-line px-5 py-[7px] text-[12px] font-bold lg:hidden">
              <span className="text-muted">오늘의 카테고리</span>
              <b className="text-[13px]">
                {isRank ? rankCategoryForRound(round) : hintsForRound(round).category}
              </b>
            </div>

            {/* 캔버스 — 내부 좌표계가 정사각이라 표시 영역도 정사각으로 고정 */}
            <div className="px-5 pb-2 pt-4 lg:flex lg:flex-1 lg:items-center lg:justify-center lg:p-0">
              <div className="dot-grid relative aspect-square w-full border border-line bg-paper lg:mx-auto lg:h-full lg:w-auto lg:max-w-full">
                <DrawCanvas
                  ref={canvasRef}
                  strokesRef={strokesRef}
                  tool={tool}
                  width={width}
                  theme={theme}
                  onChange={(count) => {
                    setStrokeCount(count)
                    // 데스크톱은 피드백을 보면서도 캔버스를 계속 만질 수 있다.
                    // 다시 그리기 시작하면 오른쪽 패널도 그리기 상태로 되돌린다.
                    if (phase === 'feedback') setPhase('draw')
                  }}
                />
                {strokeCount === 0 && (
                  <span className="pointer-events-none absolute bottom-2 left-[10px] bg-paper px-[6px] py-[2px] text-[10px] font-bold tracking-[1px] text-muted">
                    터치로 그려보세요
                  </span>
                )}
              </div>
            </div>

            {/* 모바일 도구 줄 */}
            <div className="px-5 py-[6px] lg:hidden">
              <DrawTools
                tool={tool}
                width={width}
                onTool={setTool}
                onWidth={setWidth}
                canUndo={strokeCount > 0}
                onUndo={() => canvasRef.current?.undo()}
                onClear={() => canvasRef.current?.clear()}
              />
            </div>

            {/* 제출 */}
            <div className="mt-auto flex-none border-t border-line px-5 pb-5 pt-3 lg:mt-3 lg:border-t-0 lg:p-0">
              {error && (
                <p className="mb-2 border border-accent bg-hl px-3 py-2 text-[12px] font-bold text-accent">
                  {error}
                </p>
              )}
              <Btn className="w-full" onClick={submit} disabled={phase === 'submitting'}>
                {phase === 'submitting' ? '계산 중…' : '제출하기'}
              </Btn>
              <p className="mt-2 text-center text-[11px] text-muted lg:hidden">
                {attemptNo > 0 ? (
                  <>
                    감이 왔다면{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setWrong(null)
                        setPhase('guess')
                      }}
                      className="font-bold text-accent underline"
                    >
                      단어 맞히기 →
                    </button>
                  </>
                ) : (
                  '정답 단어는 절대 보이지 않아요'
                )}
              </p>
              <div className="mt-1 flex items-center justify-center gap-4 lg:hidden">
                {attemptNo > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAttempts(true)}
                    className="text-[11px] font-bold text-accent"
                  >
                    🖼 내 그림 {attemptNo}장
                  </button>
                )}
                <Link
                  href={isRank ? '/rank' : '/result'}
                  className="text-[11px] font-bold text-accent"
                >
                  {isRank ? '🏅 내 랭크 보기' : '🏆 리더보드 보기'}
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* ══ 사이드 패널 — 모바일에선 전체 화면 ═════════════ */}
        <aside
          className={cx(
            'bg-card',
            panelOpen ? 'fixed inset-0 z-40 flex animate-dm-rise flex-col' : 'hidden',
            'lg:static lg:z-auto lg:flex lg:h-[600px] lg:w-[410px] lg:flex-none lg:animate-none lg:border lg:border-line lg:shadow-block',
          )}
        >
          {phase === 'draw' && (
            <DrawSidePanel
              round={round}
              attempts={attemptNo}
              best={state.best}
              rank={live?.rank ?? state.bestRank}
              total={live?.total ?? state.total}
              isRank={isRank}
              practice={practice}
              history={state.history}
              onShowAttempts={() => setShowAttempts(true)}
              onGuess={() => {
                setWrong(null)
                setPhase('guess')
              }}
            />
          )}

          {phase === 'submitting' && <LoadingPanel round={round} attempt={attemptNo + 1} />}

          {phase === 'feedback' && result && (
            <FeedbackPanel
              round={round}
              attempt={attemptNo}
              score={result.score}
              prev={result.prev}
              rank={result.rank}
              total={result.total}
              thumb={thumb}
              isRank={isRank}
              practice={practice}
              history={state.history}
              onShowAttempts={() => setShowAttempts(true)}
              onRedraw={() => setPhase('draw')}
              onGuess={() => {
                setWrong(null)
                setPhase('guess')
              }}
            />
          )}

          {phase === 'guess' && (
            <GuessPanel
              round={round}
              best={state.best}
              value={guess}
              onChange={setGuess}
              onSubmit={submitGuess}
              onBack={() => {
                setWrong(null)
                setPhase('draw')
              }}
              busy={guessBusy}
              wrong={wrong}
              hintsOpened={state.hintsOpened ?? []}
              onOpenHint={openHint}
              guessesLeft={guessesLeft}
              isRank={isRank}
              attempts={attemptNo}
              onOpenRankHint={
                state.attempts >= RANK_HINT_UNLOCK ? () => openRankHint('letters') : undefined
              }
              onOpenRankSketch={
                state.attempts >= RANK_SKETCH_UNLOCK ? () => openRankHint('sketch') : undefined
              }
            />
          )}
        </aside>
      </div>

      {showEmpty && <EmptyCanvasDialog onClose={() => setShowEmpty(false)} />}
      {showAttempts && (
        <AttemptDialog history={state.history} onClose={() => setShowAttempts(false)} />
      )}
    </div>
  )
}

function PlayWithRound() {
  const params = useSearchParams()
  const requested = Number(params.get('round'))
  return <PlayInner mode="normal" round={Number.isFinite(requested) ? requested : undefined} />
}

export default function PlayPage() {
  return (
    <NicknameGate>
      <Suspense fallback={<div className="min-h-[100dvh] bg-board" />}>
        <PlayWithRound />
      </Suspense>
    </NicknameGate>
  )
}
