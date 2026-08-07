import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

import { cx } from '@/lib/cx'

/* ── 화면 셸 ────────────────────────────────────────────────────
   모바일 390 우선: 전체 화면을 채운다.
   데스크톱: 시안 보드처럼 괘선 + 블록 그림자를 두른 판으로 가운데 정렬.
   ──────────────────────────────────────────────────────────── */
export function Shell({
  children,
  className,
  panelClassName,
}: {
  children: ReactNode
  className?: string
  panelClassName?: string
}) {
  return (
    <div className={cx('flex min-h-[100dvh] justify-center bg-board lg:items-center lg:p-10', className)}>
      <div
        className={cx(
          'relative flex w-full max-w-[430px] flex-col bg-card',
          'min-h-[100dvh] lg:min-h-0 lg:border lg:border-line lg:shadow-block',
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}

/* ── 버튼 ─────────────────────────────────────────────────────── */

type Variant = 'primary' | 'ghost' | 'dark' | 'disabled'
type Size = 'lg' | 'md' | 'sm'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white',
  ghost: 'bg-card text-ink',
  dark: 'bg-ink text-card',
  disabled: 'bg-field text-muted cursor-not-allowed',
}

const SIZES: Record<Size, string> = {
  lg: 'px-4 py-[18px] text-[18px]',
  md: 'px-4 py-4 text-[16px]',
  sm: 'px-4 py-[13px] text-[14px]',
}

function btnClass(variant: Variant, size: Size, className?: string) {
  return cx(
    'border border-line font-sans font-extrabold leading-none transition',
    VARIANTS[variant],
    SIZES[size],
    variant !== 'disabled' && 'cursor-pointer active:translate-y-px',
    className,
  )
}

export function Btn({
  variant = 'primary',
  size = 'lg',
  className,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={btnClass(disabled ? 'disabled' : variant, size, className)}
      {...rest}
    />
  )
}

export function BtnLink({
  href,
  variant = 'primary',
  size = 'lg',
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size }) {
  return (
    <Link href={href} className={cx(btnClass(variant, size, className), 'text-center no-underline hover:no-underline')} {...rest}>
      {children}
    </Link>
  )
}

/* ── 조각들 ───────────────────────────────────────────────────── */

/** 상단 바 — #142 + 우측 슬롯 */
export function TopBar({
  round,
  children,
  className,
}: {
  round: number | string
  children?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cx(
        'flex flex-none items-center justify-between gap-3 border-b border-line px-5 py-4',
        className,
      )}
    >
      <div className="font-exp text-[20px] font-black tracking-[-.5px]">#{round}</div>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  )
}

/** 라벨 위, 값 아래의 작은 통계 칩 */
export function StatChip({
  label,
  value,
  accent = false,
  className,
}: {
  label: string
  value: ReactNode
  accent?: boolean
  className?: string
}) {
  return (
    <div
      className={cx(
        'border px-[10px] py-1 text-center',
        accent ? 'border-accent bg-hl' : 'border-line',
        className,
      )}
    >
      <div className={cx('text-[9px] font-bold tracking-[1px]', accent ? 'text-accent' : 'text-muted')}>
        {label}
      </div>
      <div className={cx('text-[16px] font-extrabold leading-tight', accent && 'text-accent')}>{value}</div>
    </div>
  )
}

/**
 * 홈으로 나가는 길. 그리기 화면처럼 몰입하는 화면에도 항상 하나는 있어야 한다.
 * 색은 얹히는 배경(진한 헤더 / 흰 카드)에 맞춰 className 으로 넘긴다.
 */
export function HomeLink({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      title="홈으로"
      className={cx(
        'flex-none border border-current px-[7px] py-px text-[12px] font-bold no-underline hover:no-underline',
        className,
      )}
    >
      ⌂ 홈
    </Link>
  )
}

/** 시안 곳곳의 섹션 소제목 */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('text-[11px] font-extrabold tracking-[2px] text-muted', className)}>{children}</div>
  )
}

/** viewBox 0 0 100 100 낙서 타일 */
export function SketchTile({
  d,
  thumb,
  hidden,
  className,
  strokeWidth = 4,
}: {
  d: string
  thumb?: string
  /** 공개 전 남의 그림 — 그림 대신 "?" placeholder 를 보여준다. */
  hidden?: boolean
  className?: string
  strokeWidth?: number
}) {
  return (
    <div className={cx('flex-none border border-line bg-paper', className)}>
      {hidden ? (
        <HiddenSketch />
      ) : thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="그림" className="h-full w-full object-contain" />
      ) : (
        <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" stroke="var(--ink)" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
          <path d={d} />
        </svg>
      )}
    </div>
  )
}

/** 공개 전 그림 자리 — 흐린 배경 + "?" 로 placeholder 임을 분명히 한다. */
export function HiddenSketch({ className }: { className?: string }) {
  return (
    <div className={cx('flex h-full w-full items-center justify-center bg-field', className)}>
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <text
          x="50"
          y="52"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="54"
          fontWeight="800"
          fill="var(--muted)"
        >
          ?
        </text>
      </svg>
    </div>
  )
}

/** 로고 마크 */
export function Logo({ size = 52, className }: { size?: number; className?: string }) {
  return (
    <div
      className={cx('flex flex-none items-center justify-center bg-accent', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size * 0.58}
        height={size * 0.58}
        viewBox="0 0 30 30"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 24 L20 6 L25 11 L10 24 Z" />
        <path d="M5 24 L8 21" />
      </svg>
    </div>
  )
}
