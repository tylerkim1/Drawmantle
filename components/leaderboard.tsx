'use client'

import { forwardRef } from 'react'

import { HiddenSketch, SketchTile } from '@/components/ui'
import { band } from '@/lib/band'
import { cx } from '@/lib/cx'
import { MEDALS, type Entry } from '@/lib/leaderboard'

/** 시상대 카드 — TOP 3 */
export function PodiumRow({ entry }: { entry: Entry }) {
  const b = band(entry.score)
  return (
    <div
      className={cx(
        'flex items-center gap-[14px] border px-[14px] py-3',
        entry.me ? 'border-accent bg-hl' : 'border-line',
      )}
    >
      <div className="w-[34px] flex-none text-center text-[26px]">{MEDALS[entry.rank]}</div>
      <SketchTile d={entry.d} thumb={entry.thumb} hidden={entry.hidden} strokeWidth={3} className="h-[60px] w-[60px]" />
      <div className="min-w-0 flex-1">
        <div
          className={cx(
            'truncate text-[15px] font-extrabold',
            entry.me && 'text-accent',
          )}
        >
          {entry.nick}
          {entry.me && <span className="ml-[6px] bg-accent px-[6px] py-px text-[10px] text-white">나</span>}
        </div>
        {entry.attempt && (
          <div className="text-[11px] font-bold text-muted">{entry.attempt}번째 시도</div>
        )}
      </div>
      <div className="font-exp text-[30px] font-black" style={{ color: b.color }}>
        {entry.score}
      </div>
    </div>
  )
}

/** 4위부터의 리스트 행 */
export const ListRow = forwardRef<HTMLDivElement, { entry: Entry }>(function ListRow({ entry }, ref) {
  const b = band(entry.score)
  return (
    <div
      ref={ref}
      className={cx(
        'flex items-center gap-3 border px-3 py-[9px] scroll-mt-4',
        entry.me ? 'border-accent bg-hl' : 'border-line',
      )}
    >
      <div className="w-[34px] flex-none font-exp text-[15px] font-black text-muted">#{entry.rank}</div>
      <SketchTile d={entry.d} thumb={entry.thumb} hidden={entry.hidden} className="h-[38px] w-[38px]" />
      <div className="flex min-w-0 flex-1 items-center gap-[6px]">
        <span className={cx('truncate text-[14px] font-bold', entry.me ? 'text-accent' : 'text-ink')}>
          {entry.nick}
        </span>
        {entry.me && <span className="flex-none bg-accent px-[6px] py-px text-[10px] font-extrabold text-white">나</span>}
        {entry.attempt && (
          <span className="flex-none text-[11px] font-bold text-muted">· {entry.attempt}번째</span>
        )}
      </div>
      <div className="flex-none text-right">
        <div className="font-exp text-[20px] font-black leading-none" style={{ color: b.color }}>
          {entry.score}
        </div>
      </div>
    </div>
  )
})

/** 데스크톱 D·4 — 5열 갤러리 타일 */
export const GridTile = forwardRef<HTMLDivElement, { entry: Entry }>(function GridTile({ entry }, ref) {
  const b = band(entry.score)
  return (
    <div
      ref={ref}
      className={cx(
        'relative aspect-square scroll-mt-6 border-3 bg-paper',
        entry.me ? 'border-accent' : 'border-line',
      )}
    >
      {entry.hidden ? (
        <HiddenSketch />
      ) : entry.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={entry.thumb} alt={`${entry.nick}의 그림`} className="h-full w-full object-contain" />
      ) : (
        <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d={entry.d} />
        </svg>
      )}

      <div
        className="absolute left-0 top-0 flex items-center gap-1 px-2 py-[2px] font-exp text-[12px] font-black text-card"
        style={{ background: entry.me ? 'var(--accent)' : 'var(--line)' }}
      >
        {entry.rank}
        {MEDALS[entry.rank] ?? ''}
        {entry.me ? ' 나' : ''}
      </div>

      <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between gap-1 border-t border-line bg-card px-2 py-[3px]">
        <span className={cx('truncate text-[10px] font-bold', entry.me ? 'text-accent' : 'text-ink')}>
          {entry.nick}
        </span>
        {entry.attempt && (
          <span className="flex-none text-[9px] font-bold text-muted">{entry.attempt}회</span>
        )}
        <span className="flex-none font-exp text-[16px] font-black" style={{ color: b.color }}>
          {entry.score}
        </span>
      </div>
      <span className="sr-only">{entry.score}점</span>
    </div>
  )
})
