'use client'

import { useEffect, useRef, useState } from 'react'

import { GaugeBar } from '@/components/gauge-bar'
import { Btn, BtnLink, SectionLabel } from '@/components/ui'
import { band, topPercent } from '@/lib/band'
import { cx } from '@/lib/cx'
import {
  GUESS_LIMIT,
  LENGTH_HINT_AT,
  formatCountdown,
  hintsForRound,
  msUntilNextRound,
} from '@/lib/rounds'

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
        <p className="pretty mt-[10px] max-w-[240px] text-[14px] leading-[1.5] text-muted">
          AI가 당신의 걸작을 골똘히 들여다보는 중…
          <br />
          <span className="text-[12px]">첫 실행은 모델 준비로 조금 더 걸릴 수 있어요.</span>
        </p>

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

/** modelRank(후보 중 정답의 순위) → 그림 방향 피드백 한 줄. 단어는 노출하지 않는다. */
function rankMessage(modelRank?: number): string | null {
  if (!modelRank || modelRank < 1) return null
  if (modelRank === 1) return '🎯 AI는 이 그림이 정답과 가장 가깝다고 봐요 — 단어를 고민해볼 때예요!'
  if (modelRank <= 3) return '🔥 거의 다 왔어요 — 정답보다 살짝 더 닮아 보이는 게 한두 개 있어요'
  if (modelRank <= 10) return '🤔 정답보다 더 닮아 보이는 게 몇 개 있어요 — 소재를 조금 바꿔볼까요?'
  return '🧭 지금 그림은 정답과 결이 달라 보여요 — 다른 걸 그려보세요'
}

export function FeedbackPanel({
  round,
  attempt,
  score,
  prev,
  rank,
  total,
  modelRank,
  thumb,
  onRedraw,
  onGuess,
}: {
  round: number
  attempt: number
  score: number
  prev: number | null
  rank: number
  total: number
  modelRank?: number
  thumb?: string
  onRedraw: () => void
  onGuess: () => void
}) {
  const b = band(score)
  const delta = typeof prev === 'number' ? score - prev : 0
  const rankMsg = rankMessage(modelRank)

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

        {rankMsg && (
          <p className="pretty mt-3 border border-line bg-field px-3 py-[10px] text-[13px] font-bold leading-[1.5]">
            {rankMsg}
          </p>
        )}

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
      </div>

      <div className="flex-none border-t border-line px-6 pb-4 pt-3">
        <div className="flex gap-[10px]">
          <Btn variant="ghost" size="sm" className="flex-1 text-[15px]" onClick={onRedraw}>
            다시 그리기
          </Btn>
          <Btn size="sm" className="flex-1 text-[15px]" onClick={onGuess}>
            단어 맞히기
          </Btn>
        </div>
        <BtnLink href="/result" variant="ghost" size="sm" className="mt-2 block w-full text-[14px]">
          🏆 리더보드 보기
        </BtnLink>
      </div>
    </div>
  )
}

/* ── 단어 힌트 ────────────────────────────────────────────────
   카테고리는 항상 공개. 글자 수는 3번 시도 후 원하는 사람만 열어본다.
   저장 키 호환을 위해 글자 수 힌트는 예전 인덱스(1)를 그대로 쓴다.
   ──────────────────────────────────────────────────────────── */

const LENGTH_HINT_INDEX = 1

export function HintList({
  round,
  attempts,
  opened,
  onOpen,
}: {
  round: number
  attempts: number
  opened: number[]
  onOpen: (index: number) => void
}) {
  const hints = hintsForRound(round)
  const lengthOpen = opened.includes(LENGTH_HINT_INDEX)
  const lengthUnlocked = attempts >= LENGTH_HINT_AT

  return (
    <div className="mt-6 border-t border-line pt-4">
      <div className="text-[11px] font-extrabold tracking-[2px] text-muted">힌트</div>
      <div className="mt-2 flex flex-col gap-[6px]">
        <div className="flex items-center justify-between border border-line bg-field px-3 py-[9px] text-[13px] font-bold">
          <span className="text-muted">카테고리</span>
          <span className="text-[15px] font-extrabold">{hints.category}</span>
        </div>

        {lengthOpen ? (
          <div className="flex items-center justify-between border border-accent bg-hl px-3 py-[9px] text-[13px] font-bold">
            <span className="text-muted">글자 수</span>
            <span className="text-[15px] font-extrabold">{hints.length}글자</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={!lengthUnlocked}
            onClick={() => onOpen(LENGTH_HINT_INDEX)}
            className={cx(
              'flex items-center justify-between border border-line px-3 py-[9px] text-[13px] font-bold',
              lengthUnlocked
                ? 'cursor-pointer bg-card text-ink active:translate-y-px'
                : 'cursor-not-allowed bg-field text-muted',
            )}
          >
            <span>{lengthUnlocked ? '🔓' : '🔒'} 글자 수 — 원할 때만</span>
            <span className="text-[11px]">
              {lengthUnlocked ? '열어보기' : `그리기 ${LENGTH_HINT_AT}회 이후`}
            </span>
          </button>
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
  attempts,
  hintsOpened,
  onOpenHint,
  guessesLeft,
}: {
  round: number
  best: number
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  onBack: () => void
  busy: boolean
  wrong: { word: string; near: boolean } | null
  attempts: number
  hintsOpened: number[]
  onOpenHint: (index: number) => void
  guessesLeft: number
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

        <HintList round={round} attempts={attempts} opened={hintsOpened} onOpen={onOpenHint} />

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
  onGuess,
}: {
  round: number
  attempts: number
  best: number
  rank: number
  total: number
  onGuess: () => void
}) {
  const b = band(best)
  return (
    <div className="flex h-full flex-1 flex-col p-8">
      <SectionLabel>#{round} · 오늘의 그림</SectionLabel>

      <div className="mt-3 inline-flex items-center gap-2 self-start border border-line bg-field px-3 py-[7px] text-[13px] font-bold">
        <span className="text-muted">카테고리</span>
        <span className="text-[15px] font-extrabold">{hintsForRound(round).category}</span>
      </div>

      <div className="mt-auto">
        <div className="text-[13px] font-bold text-muted">내 최고 유사도</div>
        {best > 0 ? (
          <>
            <div className="font-exp text-[96px] font-black leading-[.85]" style={{ color: b.color }}>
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
        <div className="text-right">
          <div className="text-[11px] font-bold text-muted">순위</div>
          <div className="text-[22px] font-extrabold">
            {rank > 0 ? `${total}명 중 ${rank}등` : '아직 없음'}
          </div>
        </div>
      </div>

      {attempts > 0 ? (
        <Btn variant="ghost" size="sm" className="mt-4 w-full" onClick={onGuess}>
          감이 왔다면 · 단어 맞히기 →
        </Btn>
      ) : (
        <p className="pretty mt-4 text-[13px] leading-[1.5] text-muted">
          정답 단어는 절대 보이지 않아요 🤫 · 그림을 제출하면 유사도가 계산돼요.
        </p>
      )}

      <BtnLink href="/result" variant="ghost" size="sm" className="mt-3 block w-full text-[14px]">
        🏆 리더보드 보기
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
  className,
}: {
  best: number
  rank: number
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
        오늘은 이미
        <br />
        완성했어요
      </div>

      <div className="mt-4 flex gap-[22px] border border-line px-[26px] py-[14px]">
        <div>
          <div className="text-[10px] font-bold text-muted">최고 유사도</div>
          <div className="font-exp text-[30px] font-black" style={{ color: b.color }}>
            {best}
          </div>
        </div>
        <div className="w-[2px] bg-line" />
        <div>
          <div className="text-[10px] font-bold text-muted">순위</div>
          <div className="font-exp text-[30px] font-black">{rank}등</div>
        </div>
      </div>

      <div className="mt-6 text-[13px] font-bold text-muted">다음 그림까지</div>
      <div className="font-exp text-[38px] font-black tracking-[1px]">{formatCountdown(left)}</div>

      <BtnLink href="/result" size="md" className="mt-[22px] w-full max-w-[300px]">
        오늘 결과 보기
      </BtnLink>
      <BtnLink href="/archive" variant="ghost" size="sm" className="mt-3 w-full max-w-[300px]">
        지난 회차 보기
      </BtnLink>
    </div>
  )
}
