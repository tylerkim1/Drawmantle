'use client'

import { forwardRef } from 'react'

import { HiddenSketch, SketchTile } from '@/components/ui'
import { band } from '@/lib/band'
import { cx } from '@/lib/cx'
import { MEDALS, type Entry } from '@/lib/leaderboard'

export type ReactHandler = (entry: Entry, type: 'like' | 'wow') => void
export type OpenGallery = (entry: Entry) => void

/** 그림 타일을 감싸 — 공개된 그림이면 눌러서 그 사람의 회차 갤러리를 연다. */
function TileButton({
  entry,
  onOpenGallery,
  className,
  children,
}: {
  entry: Entry
  onOpenGallery?: OpenGallery
  className?: string
  children: React.ReactNode
}) {
  const clickable = !!onOpenGallery && !entry.hidden && !!entry.id
  if (!clickable) return <>{children}</>
  return (
    <button
      type="button"
      onClick={() => onOpenGallery?.(entry)}
      title={`${entry.nick}의 이번 회차 그림 보기`}
      aria-label={`${entry.nick}의 이번 회차 그림 보기`}
      className={cx('flex-none cursor-pointer active:translate-y-px', className)}
    >
      {children}
    </button>
  )
}

/** 정답을 맞힌 사람 표시 */
function SolvedBadge({ className }: { className?: string }) {
  return (
    <span
      title="오늘의 단어를 맞혔어요"
      className={cx(
        'inline-flex flex-none items-center gap-[3px] bg-ink px-[6px] py-px text-[10px] font-extrabold text-card',
        className,
      )}
    >
      ✓ 맞힘
    </span>
  )
}

/**
 * 👍/🔥 반응 칩 — 자기 그림엔 못 누르고, 같은 반응은 1회만(다시 누르면 취소).
 * 그림 위에 얹히는 자리라 배경·테두리를 꽉 채워 둔다 — 반투명하면 선 위에서 사라진다.
 */
function ReactChips({
  entry,
  onReact,
  className,
}: {
  entry: Entry
  onReact?: ReactHandler
  className?: string
}) {
  // 아직 못 본 그림(가려진 상태)에는 반응할 수 없다.
  if (!entry.id || entry.hidden) return null
  const chips: { type: 'like' | 'wow'; emoji: string; label: string; count: number; pressed: boolean }[] = [
    { type: 'like', emoji: '👍', label: '좋아요', count: entry.like ?? 0, pressed: !!entry.myLike },
    { type: 'wow', emoji: '🔥', label: '멋져요', count: entry.wow ?? 0, pressed: !!entry.myWow },
  ]
  return (
    <div className={cx('flex gap-[5px]', className)}>
      {chips.map((chip) => {
        const clickable = !!onReact && !entry.me
        return (
          <button
            key={chip.type}
            type="button"
            disabled={!clickable}
            onClick={() => onReact?.(entry, chip.type)}
            aria-pressed={chip.pressed}
            aria-label={chip.pressed ? `${chip.label} 취소` : chip.label}
            title={clickable ? (chip.pressed ? `${chip.label} 취소` : chip.label) : chip.label}
            className={cx(
              'flex items-center gap-[4px] border-2 px-[7px] py-[2px] text-[14px] leading-[1.25]',
              chip.pressed
                ? 'border-accent bg-accent text-white'
                : 'border-line bg-card text-ink shadow-[2px_2px_0_var(--line)]',
              clickable
                ? 'cursor-pointer active:translate-x-px active:translate-y-px active:shadow-none'
                : 'cursor-default',
            )}
          >
            <span>{chip.emoji}</span>
            {/* 0 도 그대로 보여 준다 — 폭이 들쭉날쭉하지 않고 "누르는 것"임이 드러난다 */}
            <span className="font-exp text-[12px] font-black">{chip.count}</span>
          </button>
        )
      })}
    </div>
  )
}

/** 시상대 카드 — TOP 3 */
export function PodiumRow({
  entry,
  onReact,
  onOpenGallery,
}: {
  entry: Entry
  onReact?: ReactHandler
  onOpenGallery?: OpenGallery
}) {
  const b = band(entry.score)
  return (
    <div
      className={cx(
        'flex items-center gap-[14px] border px-[14px] py-3',
        entry.me ? 'border-accent bg-hl' : 'border-line',
      )}
    >
      <div className="w-[34px] flex-none text-center text-[26px]">{MEDALS[entry.rank]}</div>
      <TileButton entry={entry} onOpenGallery={onOpenGallery}>
        <SketchTile d={entry.d} thumb={entry.thumb} hidden={entry.hidden} strokeWidth={3} className="h-[60px] w-[60px]" />
      </TileButton>
      <div className="min-w-0 flex-1">
        <div
          className={cx(
            'flex items-center gap-[6px] text-[15px] font-extrabold',
            entry.me && 'text-accent',
          )}
        >
          <span className="truncate">{entry.nick}</span>
          {entry.me && <span className="flex-none bg-accent px-[6px] py-px text-[10px] text-white">나</span>}
          {entry.solved && <SolvedBadge />}
        </div>
        {entry.attempt && (
          <div className="text-[11px] font-bold text-muted">{entry.attempt}번째 시도</div>
        )}
        <ReactChips entry={entry} onReact={onReact} className="mt-1" />
      </div>
      <div className="font-exp text-[30px] font-black" style={{ color: b.color }}>
        {entry.score}
      </div>
    </div>
  )
}

/** 4위부터의 리스트 행 */
export const ListRow = forwardRef<
  HTMLDivElement,
  { entry: Entry; onReact?: ReactHandler; onOpenGallery?: OpenGallery }
>(function ListRow({ entry, onReact, onOpenGallery }, ref) {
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
        <TileButton entry={entry} onOpenGallery={onOpenGallery}>
          <SketchTile d={entry.d} thumb={entry.thumb} hidden={entry.hidden} className="h-[38px] w-[38px]" />
        </TileButton>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-[6px]">
            <span className={cx('truncate text-[14px] font-bold', entry.me ? 'text-accent' : 'text-ink')}>
              {entry.nick}
            </span>
            {entry.me && <span className="flex-none bg-accent px-[6px] py-px text-[10px] font-extrabold text-white">나</span>}
            {entry.solved && <SolvedBadge />}
            {entry.attempt && (
              <span className="flex-none text-[11px] font-bold text-muted">· {entry.attempt}번째</span>
            )}
          </div>
          <ReactChips entry={entry} onReact={onReact} className="mt-[3px]" />
        </div>
        <div className="flex-none text-right">
          <div className="font-exp text-[20px] font-black leading-none" style={{ color: b.color }}>
            {entry.score}
          </div>
        </div>
      </div>
    )
  },
)

/** 데스크톱 D·4 — 5열 갤러리 타일 */
export const GridTile = forwardRef<
  HTMLDivElement,
  { entry: Entry; onReact?: ReactHandler; onOpenGallery?: OpenGallery }
>(function GridTile({ entry, onReact, onOpenGallery }, ref) {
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

      {entry.solved && <SolvedBadge className="absolute right-0 top-0" />}

      {/* 타일 전체가 갤러리 열기 버튼 — 반응 칩·라벨보다 아래에 깔아 클릭을 가리지 않는다. */}
      {onOpenGallery && !entry.hidden && entry.id && (
        <button
          type="button"
          onClick={() => onOpenGallery(entry)}
          title={`${entry.nick}의 이번 회차 그림 보기`}
          aria-label={`${entry.nick}의 이번 회차 그림 보기`}
          className="absolute inset-0 cursor-pointer"
        />
      )}

      {/* 반응 칩과 이름줄을 한 흐름에 둔다 — 따로 띄우면 칩 아래가 이름줄에 잘린다.
          빈 자리로는 클릭이 통과해야 뒤의 갤러리 열기 버튼이 계속 먹는다. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col">
        <ReactChips
          entry={entry}
          onReact={onReact}
          className="pointer-events-auto mb-[6px] ml-1 self-start"
        />
        <div className="flex items-center justify-between gap-1 border-t border-line bg-card px-2 py-[3px]">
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
      </div>
      <span className="sr-only">
        {entry.score}점{entry.solved ? ' · 맞힘' : ''}
      </span>
    </div>
  )
  },
)
