'use client'

import { useEffect, useRef, useState } from 'react'

import { AttemptOpener } from '@/components/attempt-gallery'
import { GaugeBar } from '@/components/gauge-bar'
import { Btn, BtnLink, SectionLabel } from '@/components/ui'
import { band, topPercent } from '@/lib/band'
import { cx } from '@/lib/cx'
import { rankSketchHintForRound, sketchHintForRound } from '@/lib/hint-sketches'
import { RANK_HINT_UNLOCK, RANK_SKETCH_UNLOCK } from '@/lib/rank'
import { rankCategoryForRound, rankLetterCountForRound } from '@/lib/rank-words'
import { GUESS_LIMIT, formatCountdown, hintsForRound, msUntilNextRound } from '@/lib/rounds'
import type { Attempt } from '@/lib/store'

/* ── 패널 공통 껍데기 ───────────────────────────────────────────
   모바일에서는 화면 전체, 데스크톱에서는 오른쪽 레일 카드로 쓰인다.
   ──────────────────────────────────────────────────────────── */
function PanelHead({ round, right }: { round: number; right?: React.ReactNode }) {
  return (
    <div className="flex flex-none items-center justify-between border-b border-line px-6 py-4">
      <div className="font-exp text-[18px] font-black">#{round}</div>
      <div className="text-[12px] font-bold text-muted">{right}</div>
    </div>
  )
}

/* ── 03 · 제출 중 ──────────────────────────────────────────── */

const TIPS = [
  '💡 못 그려도 괜찮습니다. 삐뚤빼뚤한 선이 의외로 점수를 잘 받기도 하거든요.',
  '💡 캔버스를 큼직하게 쓰면 형태가 더 잘 읽힙니다.',
  '💡 디테일보다 실루엣. 알아볼 수 있는 윤곽이 먼저예요.',
]

export function LoadingPanel({ round, attempt }: { round: number; attempt: number }) {
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])

  // 무료 GPU 는 대기열이 밀리면 한참 걸린다. 멈춘 게 아니라는 걸 보여준다.
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])

  const note =
    elapsed >= 30
      ? '무료 GPU 대기열이 밀리는 중이에요. 조금만 더 기다려 주세요.'
      : elapsed >= 10
        ? 'GPU 순서를 기다리는 중이에요.'
        : '첫 실행은 모델 준비로 조금 더 걸릴 수 있어요.'

  return (
    <div className="flex h-full flex-1 flex-col">
      <PanelHead round={round} right={`${attempt}번째 시도`} />
      <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
        <div className="relative h-[120px] w-[120px]">
          <svg width="120" height="120" viewBox="0 0 120 120" className="absolute inset-0 animate-dm-spin">
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="var(--line)"
              strokeWidth="3"
              strokeDasharray="40 300"
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="inline-block animate-dm-bob text-[44px]">✏️</span>
          </div>
        </div>

        <div className="mt-9 font-exp text-[24px] font-extrabold">유사도 계산 중</div>
        <p className="pretty mt-[10px] max-w-[250px] text-[14px] leading-[1.5] text-muted">
          AI가 당신의 걸작을 골똘히 들여다보는 중…
          <br />
          <span className="text-[12px]">{note}</span>
        </p>
        <div className="mt-2 font-exp text-[13px] font-black tabular-nums text-muted">
          {elapsed}초 경과
        </div>

        <div className="mt-7 h-2 w-[200px] overflow-hidden border border-line bg-field">
          <div className="h-full w-2/3 animate-dm-fill bg-accent" />
        </div>

        <p className="pretty mt-6 max-w-[260px] border-t border-line pt-4 text-[13px] leading-[1.5] text-muted">
          {tip}
        </p>
      </div>
    </div>
  )
}

/* ── 4b · 게이지 바 피드백 (확정 시안) ─────────────────────── */

export function FeedbackPanel({
  round,
  attempt,
  score,
  prev,
  rank,
  total,
  thumb,
  isRank = false,
  practice = false,
  history = [],
  onShowAttempts,
  onRedraw,
  onGuess,
}: {
  round: number
  attempt: number
  score: number
  prev: number | null
  rank: number
  total: number
  thumb?: string
  isRank?: boolean
  /** 지난 회차 연습 — 리더보드에 올라가지 않는다. */
  practice?: boolean
  history?: Attempt[]
  onShowAttempts?: () => void
  onRedraw: () => void
  onGuess: () => void
}) {
  const b = band(score)
  const delta = typeof prev === 'number' ? score - prev : 0

  return (
    <div className="flex h-full flex-1 flex-col">
      <PanelHead round={round} right={`${attempt}번째 시도`} />

      <div className="scroll-y flex min-h-0 flex-1 flex-col px-6 py-5">
        <div className="flex items-center gap-4">
          <div className="h-[72px] w-[72px] flex-none border border-line bg-paper">
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="방금 제출한 그림" className="h-full w-full object-contain" />
            ) : null}
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-exp text-[60px] font-black leading-[.9]" style={{ color: b.color }}>
                {score}
              </span>
              {delta !== 0 && (
                <span className="text-[15px] font-extrabold" style={{ color: b.color }}>
                  {delta > 0 ? '▲' : '▼'}
                  {Math.abs(delta)}
                </span>
              )}
            </div>
          </div>
        </div>

        <GaugeBar score={score} prev={prev} className="mt-6" />

        {typeof prev === 'number' && (
          <p className="mt-3 text-[13px] text-muted">
            직전 <b className="text-ink">{prev}</b> → <b className="text-ink">{score}</b>
            {delta > 0
              ? ` · ${delta}점 올랐어요`
              : delta < 0
                ? ` · ${Math.abs(delta)}점 떨어졌어요`
                : ' · 그대로예요'}
          </p>
        )}

        {onShowAttempts && (
          <AttemptOpener count={history.length} onOpen={onShowAttempts} className="mt-4" />
        )}

        {practice ? (
          <p className="pretty mt-4 border border-line bg-field px-4 py-[10px] text-[13px] font-bold leading-[1.5] text-muted">
            {isRank
              ? '지난 랭크 연습이에요. 레이팅에는 아무 영향이 없어요.'
              : '지난 회차 연습이에요. 점수는 내 기록으로만 남고 리더보드에는 올라가지 않아요.'}
          </p>
        ) : isRank ? (
          <p className="pretty mt-4 border border-line bg-field px-4 py-[10px] text-[13px] font-bold leading-[1.5] text-muted">
            랭크 모드는 순위 표시 없이 진행돼요. 맞히면 오늘 성적이 레이팅에 반영됩니다.
          </p>
        ) : (
          <div className="mt-4 flex items-center justify-between border border-line px-4 py-[10px]">
            <div>
              <div className="text-[11px] font-bold text-muted">전체 순위</div>
              <div className="text-[20px] font-extrabold">
                {total}명 중 {rank}등
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-muted">상위</div>
              <div className="text-[20px] font-extrabold text-accent">{topPercent(rank, total)}%</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex-none border-t border-line px-6 pb-4 pt-3">
        <div className="flex gap-[10px]">
          {/* 데스크톱은 왼쪽 캔버스를 그대로 이어 그릴 수 있어 이 버튼이 필요 없다. */}
          <Btn variant="ghost" size="sm" className="flex-1 text-[15px] lg:hidden" onClick={onRedraw}>
            다시 그리기
          </Btn>
          <Btn size="sm" className="flex-1 text-[15px]" onClick={onGuess}>
            단어 맞히기
          </Btn>
        </div>
        <p className="mt-2 hidden text-center text-[11px] text-muted lg:block">
          왼쪽 캔버스를 이어 그리면 바로 다시 제출할 수 있어요
        </p>
        {!isRank && (
          <BtnLink
            href={practice ? `/result?round=${round}` : '/result'}
            variant="ghost"
            size="sm"
            className="mt-2 block w-full text-[14px]"
          >
            🏆 리더보드 보기
          </BtnLink>
        )}
      </div>
    </div>
  )
}

/* ── 단어 힌트 ────────────────────────────────────────────────
   카테고리는 항상 공개. 나머지는 열기 전엔 절대 보이지 않는다.
   저장 인덱스: 1 글자 수 · 2 초성 · 3 AI 그림.
   랭크는 카테고리만 — 단, RANK_HINT_UNLOCK회를 그리면 글자 수를 열 수 있고
   열면 그날 성적이 깎인다(호출부에서 확인·기록).
   ──────────────────────────────────────────────────────────── */

export function HintList({
  round,
  opened,
  onOpen,
  categoryOnly = false,
  attempts = 0,
  onOpenRankHint,
  onOpenRankSketch,
}: {
  round: number
  opened: number[]
  onOpen: (index: number) => void
  /** 랭크 모드 — 카테고리만 주고, 시도 횟수를 채워야 힌트가 열린다. */
  categoryOnly?: boolean
  attempts?: number
  /** 글자 수(20회) */
  onOpenRankHint?: () => void
  /** AI 그림(40회) */
  onOpenRankSketch?: () => void
}) {
  const hints = hintsForRound(round)
  const category = categoryOnly ? rankCategoryForRound(round) : hints.category
  const sketch = categoryOnly ? null : sketchHintForRound(round)
  // 랭크는 자기 단어 풀이 따로라 그림도 따로다. 없는 회차면 이 힌트 자체가 안 뜬다.
  const rankSketch = categoryOnly ? rankSketchHintForRound(round) : null
  const optional = categoryOnly
    ? []
    : [
        { index: 1, name: '글자 수', value: <>{hints.length}글자</> },
        ...(sketch
          ? [
              {
                index: 3,
                name: 'AI 그림',
                value: (
                  <span className="flex flex-col items-end gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sketch.src}
                      alt="AI가 그린 그림"
                      className="h-[96px] w-[96px] border border-line bg-white object-contain"
                    />
                    <span className="text-[11px] text-muted">
                      AI 판정 유사도 <b className="text-ink">{sketch.score}</b>
                    </span>
                  </span>
                ),
              },
            ]
          : []),
        { index: 2, name: '초성', value: <>{hints.chosung}</> },
      ]

  return (
    <div className="mt-6 border-t border-line pt-4">
      <div className="text-[11px] font-extrabold tracking-[2px] text-muted">
        {categoryOnly
          ? // 그림이 없는 회차는 열릴 일이 없으니 "40회" 대신 없다고 밝힌다.
            `힌트 — 카테고리 · 글자 수 ${RANK_HINT_UNLOCK}회 · ${
              rankSketch ? `AI 그림 ${RANK_SKETCH_UNLOCK}회` : '오늘은 AI 그림 힌트가 없어요'
            }`
          : '힌트 — 원할 때만 열어보세요'}
      </div>
      <div className="mt-2 flex flex-col gap-[6px]">
        <div className="flex items-center justify-between border border-line bg-field px-3 py-[9px] text-[13px] font-bold">
          <span className="text-muted">카테고리</span>
          <span className="text-[15px] font-extrabold">{category}</span>
        </div>

        {categoryOnly &&
          (opened.includes(1) ? (
            <div className="flex items-center justify-between border border-accent bg-hl px-3 py-[9px] text-[13px] font-bold">
              <span className="text-muted">글자 수</span>
              <span className="text-[15px] font-extrabold">{rankLetterCountForRound(round)}글자</span>
            </div>
          ) : onOpenRankHint ? (
            <button
              type="button"
              onClick={onOpenRankHint}
              className="flex cursor-pointer items-center justify-between border border-line bg-card px-3 py-[9px] text-[13px] font-bold text-ink active:translate-y-px"
            >
              <span>🔓 글자 수</span>
              <span className="text-[11px] text-accent">열면 오늘 성적 -40%</span>
            </button>
          ) : (
            <div className="flex items-center justify-between border border-dashed border-line px-3 py-[9px] text-[12px] font-bold text-muted">
              <span>🔒 글자 수</span>
              <span>
                {RANK_HINT_UNLOCK}회 그리면 열려요 ({Math.min(attempts, RANK_HINT_UNLOCK)}/{RANK_HINT_UNLOCK})
              </span>
            </div>
          ))}

        {categoryOnly &&
          rankSketch &&
          (opened.includes(3) ? (
            <div className="flex items-center justify-between gap-3 border border-accent bg-hl px-3 py-[9px] text-[13px] font-bold">
              <span className="text-muted">AI 그림</span>
              <span className="flex flex-col items-end gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rankSketch.src}
                  alt="AI가 그린 그림"
                  className="h-[96px] w-[96px] border border-line bg-white object-contain"
                />
                <span className="text-[11px] text-muted">
                  AI 판정 유사도 <b className="text-ink">{rankSketch.score}</b>
                </span>
              </span>
            </div>
          ) : onOpenRankSketch ? (
            <button
              type="button"
              onClick={onOpenRankSketch}
              className="flex cursor-pointer items-center justify-between border border-line bg-card px-3 py-[9px] text-[13px] font-bold text-ink active:translate-y-px"
            >
              <span>🔓 AI 그림</span>
              <span className="text-[11px] text-accent">열면 성적 추가 -25%</span>
            </button>
          ) : (
            <div className="flex items-center justify-between border border-dashed border-line px-3 py-[9px] text-[12px] font-bold text-muted">
              <span>🔒 AI 그림</span>
              <span>
                {RANK_SKETCH_UNLOCK}회 그리면 열려요 ({Math.min(attempts, RANK_SKETCH_UNLOCK)}/
                {RANK_SKETCH_UNLOCK})
              </span>
            </div>
          ))}

        {optional.map((hint) =>
          opened.includes(hint.index) ? (
            <div
              key={hint.index}
              className="flex items-center justify-between border border-accent bg-hl px-3 py-[9px] text-[13px] font-bold"
            >
              <span className="text-muted">{hint.name}</span>
              <span className="text-[15px] font-extrabold">{hint.value}</span>
            </div>
          ) : (
            <button
              key={hint.index}
              type="button"
              onClick={() => onOpen(hint.index)}
              className="flex cursor-pointer items-center justify-between border border-line bg-card px-3 py-[9px] text-[13px] font-bold text-ink active:translate-y-px"
            >
              <span>🔓 {hint.name}</span>
              <span className="text-[11px]">열어보기</span>
            </button>
          ),
        )}
      </div>
    </div>
  )
}

/* ── 05 · 단어 맞히기 & 오답 ───────────────────────────────── */

export function GuessPanel({
  round,
  best,
  value,
  onChange,
  onSubmit,
  onBack,
  busy,
  wrong,
  hintsOpened,
  onOpenHint,
  guessesLeft,
  isRank = false,
  attempts = 0,
  onOpenRankHint,
  onOpenRankSketch,
}: {
  round: number
  best: number
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  onBack: () => void
  busy: boolean
  wrong: { word: string; near: boolean } | null
  hintsOpened: number[]
  onOpenHint: (index: number) => void
  guessesLeft: number
  isRank?: boolean
  attempts?: number
  /** 랭크 글자 수 힌트 — RANK_HINT_UNLOCK회를 넘겼을 때만 내려온다. */
  onOpenRankHint?: () => void
  /** 랭크 AI 그림 힌트 — RANK_SKETCH_UNLOCK회를 넘겼을 때만 내려온다. */
  onOpenRankSketch?: () => void
}) {
  const exhausted = guessesLeft <= 0
  const b = band(best)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [wrong])

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="flex flex-none items-center justify-between border-b border-line px-6 py-4">
        <div className="font-exp text-[18px] font-black">#{round}</div>
        <button type="button" onClick={onBack} className="text-[13px] font-bold text-accent">
          ← 그리기로
        </button>
      </div>

      <div className="scroll-y flex min-h-0 flex-1 flex-col px-6 py-6">
        {wrong ? (
          <>
            <h2 className="font-exp text-[28px] font-extrabold leading-[1.15]">아쉬워요!</h2>
            <p className="mt-[10px] text-[14px] text-muted">그 단어는 오늘의 정답이 아니에요</p>
            <div
              className="mt-6 border p-4"
              style={{
                borderColor: 'var(--hot)',
                background: 'color-mix(in srgb, var(--hot) 10%, transparent)',
              }}
            >
              <div className="flex items-center gap-[10px]">
                <span className="text-[22px]">❌</span>
                <span
                  className="text-[20px] font-extrabold line-through"
                  style={{ color: 'var(--hot)' }}
                >
                  {wrong.word}
                </span>
              </div>
              <p className="mt-2 text-[13px] text-muted">
                {wrong.near
                  ? '비슷한 결이긴 해요. 다시 그려서 유사도를 더 올려볼까요?'
                  : '조금 다른 방향인 것 같아요. 그림을 더 다듬어 볼까요?'}
              </p>
            </div>
          </>
        ) : (
          <>
            <h2 className="pretty font-exp text-[28px] font-extrabold leading-[1.15]">
              감이 왔나요?
              <br />
              단어를 적어보세요
            </h2>
            <p className="mt-[10px] text-[14px] text-muted">
              내 최고 유사도 <b style={{ color: b.color }}>{best}</b>
            </p>
          </>
        )}

        {exhausted ? (
          <div className="mt-6 border border-line bg-field p-4">
            <div className="text-[15px] font-extrabold">오늘의 맞히기 기회를 다 썼어요</div>
            <p className="pretty mt-2 text-[13px] leading-[1.5] text-muted">
              그림 유사도는 계속 올릴 수 있어요. 정답은 내일 새 회차와 함께 공개돼요!
            </p>
            <Btn variant="ghost" size="sm" className="mt-3 w-full" onClick={onBack}>
              다시 그리기
            </Btn>
          </div>
        ) : (
          <>
            <div className="mt-6 flex items-center border border-line bg-field px-4">
              <input
                ref={inputRef}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  // 한글 조합 중 Enter 는 무시 (IME 확정용 Enter)
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) onSubmit()
                }}
                placeholder={wrong ? '다른 단어 입력' : '정답 단어'}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label="정답 단어 입력"
                className="w-full flex-1 border-0 bg-transparent py-[18px] font-sans text-[22px] font-bold text-ink outline-none"
              />
              {!value && <span className="h-[26px] w-[2px] animate-dm-pulse bg-accent" aria-hidden />}
            </div>

            <Btn
              className="mt-[14px] w-full"
              size="md"
              onClick={onSubmit}
              disabled={busy || !value.trim()}
            >
              {busy ? '확인 중…' : wrong ? '다시 맞히기' : '맞히기'}
            </Btn>

            <p className="mt-2 text-center text-[12px] font-bold text-muted">
              오늘 남은 기회{' '}
              <b className={guessesLeft <= 2 ? 'text-accent' : 'text-ink'}>
                {guessesLeft}/{GUESS_LIMIT}
              </b>
            </p>

            {wrong && (
              <Btn variant="ghost" size="sm" className="mt-[10px] w-full" onClick={onBack}>
                다시 그리기
              </Btn>
            )}
          </>
        )}

        <p className="pretty mt-[14px] text-[12px] leading-[1.5] text-muted">
          틀려도 점수·순위에는 영향이 없어요. 확신이 설 때 신중하게 써보세요.
        </p>

        <HintList
          round={round}
          attempts={attempts}
          onOpenRankHint={onOpenRankHint}
          onOpenRankSketch={onOpenRankSketch}
          opened={hintsOpened}
          onOpen={onOpenHint}
          categoryOnly={isRank}
        />

        <p className="mt-auto pt-4 text-center text-[12px] text-muted">한글 한 단어 · 띄어쓰기 없이</p>
      </div>
    </div>
  )
}

/* ── 드로잉 중 데스크톱 우측 레일 ──────────────────────────── */

export function DrawSidePanel({
  round,
  attempts,
  best,
  rank,
  total,
  isRank = false,
  practice = false,
  history = [],
  onShowAttempts,
  onGuess,
}: {
  round: number
  attempts: number
  best: number
  rank: number
  total: number
  isRank?: boolean
  practice?: boolean
  history?: Attempt[]
  onShowAttempts?: () => void
  onGuess: () => void
}) {
  const b = band(best)
  // 이 회차에 AI 그림 힌트가 준비돼 있는지 — 없으면 안내에서 아예 뺀다.
  const hasRankSketch = isRank && !!rankSketchHintForRound(round)
  return (
    <div className="flex h-full flex-1 flex-col p-8">
      <SectionLabel>
        #{round} · {isRank ? '랭크 · 오늘의 그림' : practice ? '지난 회차 연습' : '오늘의 그림'}
      </SectionLabel>

      <div className="mt-3 inline-flex items-center gap-2 self-start border border-line bg-field px-3 py-[7px] text-[13px] font-bold">
        <span className="text-muted">카테고리</span>
        <span className="text-[15px] font-extrabold">
          {isRank ? rankCategoryForRound(round) : hintsForRound(round).category}
        </span>
      </div>
      {isRank && (
        <div className="mt-2 text-[12px] font-bold text-muted">
          {hasRankSketch
            ? attempts >= RANK_SKETCH_UNLOCK
              ? '단어 맞히기에서 글자 수·AI 그림 힌트를 열 수 있어요 (성적 차감)'
              : attempts >= RANK_HINT_UNLOCK
                ? `글자 수 힌트를 열 수 있어요 (-40%) · AI 그림은 ${RANK_SKETCH_UNLOCK}회부터`
                : `힌트는 ${RANK_HINT_UNLOCK}회에 글자 수, ${RANK_SKETCH_UNLOCK}회에 AI 그림이 열려요`
            : attempts >= RANK_HINT_UNLOCK
              ? '단어 맞히기에서 글자 수 힌트를 열 수 있어요 (-40%) · 오늘은 AI 그림 힌트가 없어요'
              : `힌트는 ${RANK_HINT_UNLOCK}회에 글자 수가 열려요 · 오늘은 AI 그림 힌트가 없어요`}
        </div>
      )}

      {onShowAttempts && (
        <AttemptOpener count={history.length} onOpen={onShowAttempts} className="mt-5" />
      )}

      <div className="mt-auto">
        <div className="text-[13px] font-bold text-muted">내 최고 유사도</div>
        {best > 0 ? (
          <>
            <div className="font-exp text-[72px] font-black leading-[.85]" style={{ color: b.color }}>
              {best}
            </div>
          </>
        ) : (
          <>
            <div className="mt-2 flex h-[76px] w-full items-center border border-dashed border-line px-4 text-[15px] font-bold text-muted">
              아직 제출 전이에요
            </div>
            <div className="mt-2 text-[13px] text-muted">
              한 획이라도 그리면 바로 재볼 수 있어요.
            </div>
          </>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
        <div>
          <div className="text-[11px] font-bold text-muted">시도</div>
          <div className="text-[22px] font-extrabold">{attempts}회</div>
        </div>
        {!isRank && !practice && (
          <div className="text-right">
            <div className="text-[11px] font-bold text-muted">순위</div>
            <div className="text-[22px] font-extrabold">
              {rank > 0 ? `${total}명 중 ${rank}등` : '아직 없음'}
            </div>
          </div>
        )}
      </div>

      {attempts > 0 ? (
        <Btn variant="ghost" size="sm" className="mt-4 w-full" onClick={onGuess}>
          감이 왔다면 · 단어 맞히기 →
        </Btn>
      ) : (
        <p className="pretty mt-4 text-[13px] leading-[1.5] text-muted">
          정답 단어는 절대 보이지 않아요 · 그림을 제출하면 유사도가 계산돼요.
        </p>
      )}

      <BtnLink
        href={isRank ? '/rank' : practice ? `/result?round=${round}` : '/result'}
        variant="ghost"
        size="sm"
        className="mt-3 block w-full text-[14px]"
      >
        {isRank ? '🏅 내 랭크 보기' : '🏆 리더보드 보기'}
      </BtnLink>
    </div>
  )
}

/* ── 8c · 빈 캔버스 제출 ───────────────────────────────────── */

export function EmptyCanvasDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-7"
      style={{ background: 'color-mix(in srgb, var(--ink) 30%, transparent)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="empty-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[340px] animate-dm-pop border border-line bg-card p-7 text-center shadow-block-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[40px]">✏️</div>
        <div id="empty-title" className="mt-3 font-exp text-[20px] font-black">
          빈 캔버스는 못 내요
        </div>
        <p className="pretty mt-2 text-[14px] leading-[1.5] text-muted">
          한 획이라도 그려야 유사도를 잴 수 있어요. 작대기 하나도 좋아요!
        </p>
        <Btn size="sm" className="mt-[18px] w-full text-[15px]" onClick={onClose} autoFocus>
          그리러 가기
        </Btn>
      </div>
    </div>
  )
}

/* ── 8b · 오늘 이미 완성 ───────────────────────────────────── */

export function AlreadyPlayedScreen({
  best,
  rank,
  round,
  isRank = false,
  practice = false,
  className,
}: {
  best: number
  rank: number
  round?: number
  /** 랭크 모드 — 일반 모드의 리더보드·지난 회차로 보내면 안 된다. */
  isRank?: boolean
  /** 지난 회차 연습을 끝낸 경우 — 다음 회차 카운트다운은 의미가 없다. */
  practice?: boolean
  className?: string
}) {
  const [left, setLeft] = useState(() => msUntilNextRound())
  const b = band(best)

  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilNextRound()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className={cx('flex flex-1 flex-col items-center justify-center p-9 text-center', className)}>
      <div
        className="flex h-[76px] w-[76px] items-center justify-center text-[40px] text-white"
        style={{ background: 'var(--hot)' }}
      >
        ✓
      </div>
      <div className="mt-6 font-exp text-[26px] font-black leading-[1.2]">
        {practice ? (
          <>
            지난 회차
            <br />
            완성했어요
          </>
        ) : (
          <>
            오늘은 이미
            <br />
            완성했어요
          </>
        )}
      </div>

      <div className="mt-4 flex gap-[22px] border border-line px-[26px] py-[14px]">
        <div>
          <div className="text-[10px] font-bold text-muted">최고 유사도</div>
          <div className="font-exp text-[30px] font-black" style={{ color: b.color }}>
            {best}
          </div>
        </div>
        {/* 랭크 모드는 회차 순위를 매기지 않고(레이팅만 움직인다), 연습은 아예 안 올라간다. */}
        {!practice && !isRank && (
          <>
            <div className="w-[2px] bg-line" />
            <div>
              <div className="text-[10px] font-bold text-muted">순위</div>
              <div className="font-exp text-[30px] font-black">{rank}등</div>
            </div>
          </>
        )}
      </div>

      {practice ? (
        <p className="pretty mt-5 max-w-[280px] text-[13px] leading-[1.5] text-muted">
          연습이라 리더보드·레이팅에는 아무 영향이 없어요.
        </p>
      ) : (
        <>
          <div className="mt-6 text-[13px] font-bold text-muted">다음 그림까지</div>
          <div className="font-exp text-[38px] font-black tracking-[1px]">{formatCountdown(left)}</div>
        </>
      )}

      {/* 랭크 모드에는 일반 모드의 리더보드도 지난 회차 목록도 없다. */}
      <BtnLink
        href={isRank ? '/rank' : practice && round ? `/result?round=${round}` : '/result'}
        size="md"
        className="mt-[22px] w-full max-w-[300px]"
      >
        {isRank ? '🏅 랭크 순위 보기' : practice ? '이 회차 결과 보기' : '오늘 결과 보기'}
      </BtnLink>
      <BtnLink
        href={isRank ? '/' : '/archive'}
        variant="ghost"
        size="sm"
        className="mt-3 w-full max-w-[300px]"
      >
        {isRank ? '홈으로' : '지난 회차 보기'}
      </BtnLink>
    </div>
  )
}
