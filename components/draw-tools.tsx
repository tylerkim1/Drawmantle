'use client'

import { cx } from '@/lib/cx'
import type { PenWidth, Tool } from './draw-canvas'

const DOT: Record<PenWidth, number> = { 1: 5, 2: 10, 3: 16 }
const WIDTH_LABEL: Record<PenWidth, string> = { 1: '가늘게', 2: '보통', 3: '굵게' }

function ToolBtn({
  active,
  label,
  shortcut,
  onClick,
  disabled,
  size,
  children,
}: {
  active?: boolean
  label: string
  /** 키보드 단축키 — 버튼 구석에 작게 표시한다. */
  shortcut?: string
  onClick: () => void
  disabled?: boolean
  size: number
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={shortcut ? `${label} (${shortcut.toUpperCase()})` : label}
      aria-label={shortcut ? `${label}, 단축키 ${shortcut.toUpperCase()}` : label}
      aria-pressed={active}
      style={{ width: size, height: size }}
      className={cx(
        'relative flex flex-none items-center justify-center border transition',
        active ? 'border-accent bg-hl' : 'border-line bg-card',
        disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer active:translate-y-px',
      )}
    >
      {children}
      {shortcut && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-[1px] right-[3px] hidden text-[9px] font-extrabold leading-none text-muted lg:block"
        >
          {shortcut.toUpperCase()}
        </span>
      )}
    </button>
  )
}

function PenIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--ink)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 19l7-7 3 3-7 7-3-3z" />
      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="M2 2l7.586 7.586" />
    </svg>
  )
}

function EraserIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--ink)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* 기울어진 지우개 몸통 + 바닥선 + 접힌 선 (Lucide eraser) */}
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  )
}

function UndoIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--ink)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 7 L4 12 L9 17" />
      <path d="M4 12 H15 a5 5 0 0 1 0 10 H11" />
    </svg>
  )
}

export function DrawTools({
  tool,
  width,
  onTool,
  onWidth,
  onUndo,
  onClear,
  canUndo,
  orientation = 'row',
}: {
  tool: Tool
  width: PenWidth
  onTool: (t: Tool) => void
  onWidth: (w: PenWidth) => void
  onUndo: () => void
  onClear: () => void
  canUndo: boolean
  orientation?: 'row' | 'column'
}) {
  const size = orientation === 'row' ? 40 : 44
  const eraser = tool === 'eraser'

  // 굵기는 지금 고른 도구(펜/지우개)에 적용된다.
  const widths = ([1, 2, 3] as PenWidth[]).map((w) => (
    <ToolBtn
      key={w}
      size={size}
      label={`${eraser ? '지우개' : '펜'} ${WIDTH_LABEL[w]}`}
      active={width === w}
      onClick={() => onWidth(w)}
    >
      <span
        className={cx('rounded-full', eraser ? 'border-2 border-ink bg-card' : 'bg-ink')}
        style={{ width: DOT[w], height: DOT[w] }}
      />
    </ToolBtn>
  ))

  const tools = (
    <>
      <ToolBtn size={size} label="펜" active={!eraser} onClick={() => onTool('pen')}>
        <PenIcon />
      </ToolBtn>
      <ToolBtn size={size} label="지우개" active={eraser} onClick={() => onTool('eraser')}>
        <EraserIcon />
      </ToolBtn>
    </>
  )

  const actions = (
    <>
      <ToolBtn size={size} label="되돌리기" shortcut="z" onClick={onUndo} disabled={!canUndo}>
        <UndoIcon />
      </ToolBtn>
      <ToolBtn size={size} label="전체 지우기" shortcut="c" onClick={onClear} disabled={!canUndo}>
        <span className="text-[11px] font-extrabold text-muted">CLR</span>
      </ToolBtn>
    </>
  )

  if (orientation === 'column') {
    return (
      <div className="flex w-20 flex-none flex-col items-center gap-[10px] border-r border-line py-4">
        {tools}
        <div className="my-1 h-[2px] w-9 bg-line" />
        {widths}
        <div className="my-1 h-[2px] w-9 bg-line" />
        {actions}
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex gap-[6px]">{tools}</div>
      <div className="flex gap-[6px]">{widths}</div>
      <div className="flex gap-[6px]">{actions}</div>
    </div>
  )
}
