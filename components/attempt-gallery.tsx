'use client'

import { useEffect } from 'react'

import { band } from '@/lib/band'
import { cx } from '@/lib/cx'
import type { Attempt } from '@/lib/store'

/** 그림 한 장 — 몇 번째 시도였고 몇 점이었는지. */
function AttemptTile({
  attempt,
  index,
  size,
  practice = false,
}: {
  attempt: Attempt
  index: number
  size: 'sm' | 'md'
  /** 연습 기록 — 리더보드에 올라가지 않는다. 점선으로 구분한다. */
  practice?: boolean
}) {
  return (
    <div className={cx('flex-none', size === 'sm' ? 'w-[56px]' : 'w-[72px]')}>
      <div
        className={cx(
          'relative aspect-square bg-paper',
          practice ? 'border border-dashed border-muted' : 'border border-line',
        )}
      >
        {attempt.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={attempt.thumb}
            alt={`${index + 1}번째 시도`}
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted">
            —
          </span>
        )}
        <span
          className={cx(
            'absolute left-0 top-0 px-[5px] py-px text-[10px] font-black text-card',
            practice ? 'bg-muted' : 'bg-line',
          )}
        >
          {index + 1}
        </span>
      </div>
      <div
        className={cx(
          'mt-1 text-center font-exp font-black',
          size === 'sm' ? 'text-[13px]' : 'text-[15px]',
        )}
        style={{ color: band(attempt.score).color }}
      >
        {attempt.score}
      </div>
    </div>
  )
}

/**
 * 유사도가 높은 순으로 세우되, 뱃지의 번호는 원래 몇 번째 시도였는지를 유지한다.
 * 같은 점수면 먼저 그린 쪽이 앞이다.
 */
export function byScore<T>(items: T[], score: (item: T) => number): { item: T; index: number }[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => score(b.item) - score(a.item) || a.index - b.index)
}

/** 격자로 펼쳐 보기 — 결과 페이지·다이얼로그용. */
export function AttemptGrid({
  history,
  practice = false,
}: {
  history: Attempt[]
  practice?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {byScore(history, (h) => h.score).map(({ item, index }) => (
        <AttemptTile key={index} attempt={item} index={index} size="md" practice={practice} />
      ))}
    </div>
  )
}

/**
 * 그림들을 여는 버튼 — 좁은 패널에 늘어놓으면 가로로 밀려나므로,
 * 열어서 보는 방식으로 둔다.
 */
export function AttemptOpener({
  count,
  onOpen,
  className,
}: {
  count: number
  onOpen: () => void
  className?: string
}) {
  if (count === 0) return null
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        'flex w-full cursor-pointer items-center justify-between border border-line bg-card px-3 py-[10px] text-[13px] font-bold text-ink active:translate-y-px',
        className,
      )}
    >
      <span>🖼 내 그림 {count}장</span>
      <span className="text-[11px] text-muted">모아보기</span>
    </button>
  )
}

/** 모바일에서 그리는 중에 여는 전체 보기. */
export function AttemptDialog({
  history,
  onClose,
}: {
  history: Attempt[]
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ background: 'color-mix(in srgb, var(--ink) 35%, transparent)' }}
      role="dialog"
      aria-modal="true"
      aria-label="이번 회차 내 그림"
      onClick={onClose}
    >
      <div
        className="max-h-[82dvh] w-full max-w-[460px] animate-dm-pop overflow-y-auto border border-line bg-card p-6 shadow-block"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[2px] text-muted">
              이번 회차 내 그림
            </div>
            <div className="mt-1 font-exp text-[20px] font-black">{history.length}번 시도</div>
            <div className="mt-[2px] text-[11px] text-muted">유사도 높은 순 · 번호는 시도 순서</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex-none text-[13px] font-bold text-accent"
          >
            닫기 ✕
          </button>
        </div>

        {history.length === 0 ? (
          <div className="py-12 text-center text-[14px] text-muted">아직 제출한 그림이 없어요.</div>
        ) : (
          <div className="mt-4">
            <AttemptGrid history={history} />
          </div>
        )}

      </div>
    </div>
  )
}
