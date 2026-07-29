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
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2">
      <path d="M4 15 L11 8 L20 8 L20 20 L9 20 Z" />
      <path d="M4 20 L20 20" />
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
