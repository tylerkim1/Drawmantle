'use client'

import { GAUGE_ZONES, band } from '@/lib/band'
import { cx } from '@/lib/cx'

/** 시안 4b — 0·차갑다 → 미지근 → 뜨겁다·100 위에 직전/현재 마커를 세운다. */
export function GaugeBar({
  score,
  prev,
  className,
}: {
  score: number
  prev?: number | null
  className?: string
}) {
  const clamp = (n: number) => Math.max(0, Math.min(100, n))
  const cur = clamp(score)
  const hasPrev = typeof prev === 'number' && prev > 0 && prev !== score
  const prevPos = hasPrev ? clamp(prev as number) : 0
  const delta = hasPrev ? score - (prev as number) : 0

  return (
    <div className={className}>
      <div className="relative flex h-[34px] border border-line">
        {GAUGE_ZONES.map((z) => (
          <div
            key={z.key}
            style={{
              width: `${z.width}%`,
              background: `color-mix(in srgb, var(--${z.key}) ${z.key === 'cold' ? 22 : 26}%, transparent)`,
            }}
          />
        ))}

        {hasPrev && (
          <div
            aria-hidden
            className="absolute -top-[6px] -bottom-[6px] w-[2px] bg-muted"
            style={{ left: `${prevPos}%` }}
          />
        )}
        <div
          aria-hidden
          className="absolute -top-[6px] -bottom-[6px] w-[4px] bg-ink"
          style={{ left: `${cur}%`, transform: 'translateX(-1px)' }}
        />
      </div>

      {/* 마커 값 */}
      <div className="relative mt-1 h-[22px] text-[11px] font-extrabold">
        {hasPrev && (
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap text-muted"
            style={{ left: `${prevPos}%` }}
          >
            {prev}
          </span>
        )}
        <span
          className="absolute -translate-x-1/2 whitespace-nowrap text-ink"
          style={{ left: `${cur}%` }}
        >
          {score}
          {hasPrev && (delta > 0 ? ' ▲' : delta < 0 ? ' ▼' : '')}
        </span>
      </div>

      <div className="mt-[2px] flex justify-between text-[11px] font-bold text-muted">
        <span>0 · 차갑다</span>
        <span>미지근</span>
        <span>뜨겁다 · 100</span>
      </div>
    </div>
  )
}

/** 숫자 + 온도 라벨은 언제나 한 몸으로 — 프로젝트 전역 규칙. */
export function ScoreWithBand({
  score,
  size = 'md',
  delta,
  className,
}: {
  score: number
  size?: 'sm' | 'md' | 'lg' | 'xl'
  delta?: number | null
  className?: string
}) {
  const b = band(score)
  const num = {
    sm: 'text-[20px]',
    md: 'text-[32px]',
    lg: 'text-[60px]',
    xl: 'text-[96px]',
  }[size]
  const lbl = {
    sm: 'text-[10px]',
    md: 'text-[13px]',
    lg: 'text-[16px]',
    xl: 'text-[18px]',
  }[size]

  return (
    <div className={cx('flex flex-col', className)}>
      <div className="flex items-baseline gap-2">
        <span className={cx('font-exp font-black leading-[.9]', num)} style={{ color: b.color }}>
          {score}
        </span>
        {typeof delta === 'number' && delta !== 0 && (
          <span className="text-[15px] font-extrabold" style={{ color: b.color }}>
            {delta > 0 ? '▲' : '▼'}
            {Math.abs(delta)}
          </span>
        )}
      </div>
      <div className={cx('font-extrabold', lbl)} style={{ color: b.color }}>
        {b.icon} {b.label}
      </div>
    </div>
  )
}
