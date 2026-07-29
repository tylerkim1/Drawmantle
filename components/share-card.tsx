'use client'

import { useCallback, useRef, useState } from 'react'

import { Btn } from '@/components/ui'
import { band, topPercent } from '@/lib/band'

export type ShareData = {
  round: number
  score: number
  rank: number
  total: number
  /** 시도별 점수 — 차갑다→뜨겁다 색 칩으로 그려진다 */
  trail: number[]
}

function cssVar(name: string, fallback: string) {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

/** 정답 단어와 그림은 넣지 않는다 — 스포일러 없는 자랑용 카드. */
async function renderShareImage(data: ShareData): Promise<string> {
  const W = 360
  const H = 380
  const S = 3 // 3배 해상도

  const c = document.createElement('canvas')
  c.width = W * S
  c.height = H * S
  const ctx = c.getContext('2d')
  if (!ctx) return ''
  ctx.scale(S, S)

  try {
    await document.fonts.ready
  } catch {
    /* 폰트 로딩 실패해도 시스템 폰트로 그린다 */
  }

  const ink = cssVar('--ink', '#161514')
  const paper = cssVar('--paper', '#ffffff')
  const line = cssVar('--line', '#161514')
  const muted = cssVar('--muted', '#7c7770')
  const accent = cssVar('--accent', '#ec3013')
  const colors: Record<string, string> = {
    cold: cssVar('--cold', '#2f6f8f'),
    warm: cssVar('--warm', '#c8860a'),
    hot: cssVar('--hot', '#ec3013'),
  }

  const b = band(data.score)
  const bandColor = colors[b.key]

  ctx.fillStyle = paper
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.strokeRect(1, 1, W - 2, H - 2)

  const center = W / 2

  // 헤더 — 로고 + 그맨틀 #142
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ink
  ctx.font = '900 20px Archivo, system-ui, sans-serif'
  const title = `그맨틀 #${data.round}`
  const titleW = ctx.measureText(title).width
  const markX = center - titleW / 2 - 34
  ctx.fillStyle = accent
  ctx.fillRect(markX, 30, 26, 26)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(markX + 4, 30 + 21)
  ctx.lineTo(markX + 17, 30 + 5)
  ctx.lineTo(markX + 22, 30 + 10)
  ctx.lineTo(markX + 9, 30 + 21)
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.fillText(title, center + 17, 50)

  // 시도 칩 — 차갑다 → 뜨겁다
  const trail = data.trail.slice(-9)
  const chip = 26
  const gap = 6
  const rowW = trail.length * chip + (trail.length - 1) * gap
  let x = center - rowW / 2
  for (const s of trail) {
    ctx.fillStyle = colors[band(s).key]
    ctx.fillRect(x, 84, chip, chip)
    ctx.strokeStyle = line
    ctx.lineWidth = 2
    ctx.strokeRect(x, 84, chip, chip)
    x += chip + gap
  }

  ctx.fillStyle = muted
  ctx.font = '700 11px Archivo, system-ui, sans-serif'
  ctx.fillText(`차갑다 → 뜨겁다 · ${data.trail.length}번의 시도`, center, 132)

  // 점수 + 온도 라벨 (항상 함께)
  ctx.fillStyle = bandColor
  ctx.font = '900 76px Archivo, system-ui, sans-serif'
  ctx.fillText(String(data.score), center, 214)
  ctx.font = '800 17px Archivo, system-ui, sans-serif'
  ctx.fillText(`${b.icon} ${b.label}`, center, 240)

  // 구분선 + 순위
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(28, 268)
  ctx.lineTo(W - 28, 268)
  ctx.stroke()

  ctx.fillStyle = ink
  ctx.font = '700 14px Archivo, system-ui, sans-serif'
  ctx.fillText(
    `${data.total}명 중 ${data.rank}등 · 상위 ${topPercent(data.rank, data.total)}%`,
    center,
    294,
  )

  ctx.fillStyle = muted
  ctx.font = '700 11px Archivo, system-ui, sans-serif'
  ctx.fillText('D R A W M A N T L E . G A M E', center, 330)

  return c.toDataURL('image/png')
}

/** 시안 07 — 공유 카드 */
export function ShareCard({ data }: { data: ShareData }) {
  const b = band(data.score)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const anchorRef = useRef<HTMLAnchorElement>(null)

  const save = useCallback(async () => {
    setBusy(true)
    setNote(null)
    const filename = `drawmantle-${data.round}.png`

    try {
      const url = await renderShareImage(data)
      if (!url) {
        setNote('이미지를 만들지 못했어요')
        return
      }

      // 1) 터치 기기에서만 공유 시트를 시도한다.
      //    데스크톱 Chrome 은 canShare 가 true 를 돌려주고도 공유 대상이 없으면
      //    30초쯤 매달린 뒤 AbortError 로 끝난다 — 버튼이 그동안 먹통이 된다.
      const nav = navigator as Navigator & { canShare?: (d: { files?: File[] }) => boolean }
      const touchFirst = window.matchMedia?.('(pointer: coarse)').matches ?? false

      if (touchFirst && nav.canShare && nav.share) {
        try {
          const blob = await (await fetch(url)).blob()
          const file = new File([blob], filename, { type: 'image/png' })
          if (nav.canShare({ files: [file] })) {
            await nav.share({
              files: [file],
              title: `그맨틀 #${data.round}`,
              text: `그맨틀 #${data.round} · ${data.score} ${b.label} · ${data.total}명 중 ${data.rank}등`,
            })
            return
          }
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') {
            setNote('공유를 취소했어요')
            return
          }
          // 그 밖의 실패는 다운로드로 폴백한다.
        }
      }

      // 2) 다운로드 폴백
      const a = anchorRef.current
      if (!a) {
        setNote('저장하지 못했어요')
        return
      }
      a.href = url
      a.download = filename
      a.click()
      setNote('이미지로 저장했어요 ✓')
    } catch {
      setNote('저장하지 못했어요')
    } finally {
      setBusy(false)
    }
  }, [b.label, data])

  const trail = data.trail.slice(-9)

  return (
    <div className="w-full">
      <div className="border border-line bg-paper p-7 text-center shadow-block-sm">
        <div className="flex items-center justify-center gap-2">
          <div className="flex h-[26px] w-[26px] items-center justify-center bg-accent">
            <svg width="15" height="15" viewBox="0 0 30 30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 24 L20 6 L25 11 L10 24 Z" />
            </svg>
          </div>
          <span className="font-exp text-[20px] font-black">그맨틀 #{data.round}</span>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-[6px]">
          {trail.map((s, i) => (
            <span
              key={i}
              className="h-[26px] w-[26px] border border-line"
              style={{ background: `var(--${band(s).key})` }}
              title={`${i + 1}번째 시도 · ${s} ${band(s).label}`}
            />
          ))}
        </div>
        <div className="mt-2 text-[11px] font-bold text-muted">
          차갑다 → 뜨겁다 · {data.trail.length}번의 시도
        </div>

        <div className="mt-5 font-exp text-[76px] font-black leading-[.9]" style={{ color: b.color }}>
          {data.score}
        </div>
        <div className="text-[17px] font-extrabold" style={{ color: b.color }}>
          {b.icon} {b.label}
        </div>

        <div className="mt-3 border-t border-line pt-3 text-[14px] font-bold">
          {data.total}명 중 {data.rank}등 · 상위 {topPercent(data.rank, data.total)}%
        </div>
        <div className="mt-[14px] text-[11px] font-bold tracking-[2px] text-muted">DRAWMANTLE.GAME</div>
      </div>

      <Btn className="mt-[14px] w-full" size="md" onClick={save} disabled={busy}>
        {busy ? '만드는 중…' : '🖼️ 이미지로 저장'}
      </Btn>
      <p className="mt-2 text-center text-[12px] text-muted" aria-live="polite">
        {note ?? '정답 단어와 그림은 가려져요 — 안전하게 자랑'}
      </p>
      {/* eslint-disable-next-line jsx-a11y/anchor-has-content */}
      <a ref={anchorRef} className="hidden" aria-hidden />
    </div>
  )
}
