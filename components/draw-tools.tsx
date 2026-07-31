'use client'

import { cx } from '@/lib/cx'
import type { PenWidth, Tool } from './draw-canvas'

const DOT: Record<PenWidth, number> = { 1: 5, 2: 10, 3: 16 }
const PEN_LABEL: Record<PenWidth, string> = { 1: '가는 펜', 2: '보통 펜', 3: '굵은 펜' }

function ToolBtn({
  active,
  label,
  onClick,
  disabled,
  size,
  children,
}: {
  active?: boolean
  label: string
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
      title={label}
      aria-label={label}
      aria-pressed={active}
      style={{ width: size, height: size }}
      className={cx(
        'flex flex-none items-center justify-center border transition',
        active ? 'border-accent bg-hl' : 'border-line bg-card',
        disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer active:translate-y-px',
      )}
    >
      {children}
    </button>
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
  const pens = ([1, 2, 3] as PenWidth[]).map((w) => (
    <ToolBtn
      key={w}
      size={size}
      label={PEN_LABEL[w]}
      active={tool === 'pen' && width === w}
      onClick={() => {
        onTool('pen')
        onWidth(w)
      }}
    >
      <span className="rounded-full bg-ink" style={{ width: DOT[w], height: DOT[w] }} />
    </ToolBtn>
  ))

  const actions = (
    <>
      <ToolBtn size={size} label="지우개" active={tool === 'eraser'} onClick={() => onTool('eraser')}>
        <EraserIcon />
      </ToolBtn>
      <ToolBtn size={size} label="되돌리기" onClick={onUndo} disabled={!canUndo}>
        <UndoIcon />
      </ToolBtn>
      <ToolBtn size={size} label="전체 지우기" onClick={onClear} disabled={!canUndo}>
        <span className="text-[11px] font-extrabold text-muted">CLR</span>
      </ToolBtn>
    </>
  )

  if (orientation === 'column') {
    return (
      <div className="flex w-20 flex-none flex-col items-center gap-[10px] border-r border-line py-4">
        {pens}
        <div className="my-1 h-[2px] w-9 bg-line" />
        {actions}
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex gap-[6px]">{pens}</div>
      <div className="flex gap-[6px]">{actions}</div>
    </div>
  )
}
