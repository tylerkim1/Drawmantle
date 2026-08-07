'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { Btn } from '@/components/ui'
import { band, topPercent } from '@/lib/band'

export type ShareData = {
  round: number
  score: number
  rank: number
  total: number
  /** 자랑할 내 그림 — 정답을 맞힌 뒤에만 공유 카드가 뜬다. */
  thumb?: string
  /** 정답 단어 (맞힌 뒤라 카드에 실어도 된다) */
  answer?: string
  /** 순위에 들어가지 않는 기록(연습 · 당일 미완성) — 등수 대신 그렇게 밝힌다. */
  practice?: boolean
}

function cssVar(name: string, fallback: string) {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/** 내 그림이 주인공인 자랑 카드. */
async function renderShareImage(data: ShareData): Promise<string> {
  const W = 360
  const H = 470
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
  const bandColor = cssVar(`--${band(data.score).key}`, accent)

  ctx.fillStyle = paper
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.strokeRect(1, 1, W - 2, H - 2)

  const center = W / 2

  // 헤더 — 로고 + 그맨틀 #N
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ink
  ctx.font = '900 20px Archivo, system-ui, sans-serif'
  const title = `그맨틀 #${data.round}`
  const titleW = ctx.measureText(title).width
  const markX = center - titleW / 2 - 34
  ctx.fillStyle = accent
  ctx.fillRect(markX, 28, 26, 26)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(markX + 4, 28 + 21)
  ctx.lineTo(markX + 17, 28 + 5)
  ctx.lineTo(markX + 22, 28 + 10)
  ctx.lineTo(markX + 9, 28 + 21)
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.fillText(title, center + 17, 48)

  // 주인공 — 내 그림
  const boxSize = 260
  const boxX = center - boxSize / 2
  const boxY = 74
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(boxX, boxY, boxSize, boxSize)
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.strokeRect(boxX, boxY, boxSize, boxSize)
  if (data.thumb) {
    try {
      const img = await loadImage(data.thumb)
      const scale = Math.min(boxSize / img.width, boxSize / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, center - w / 2, boxY + (boxSize - h) / 2, w, h)
    } catch {
      /* 그림을 못 불러오면 빈 캔버스로 둔다 */
    }
  }

  // 정답 단어 + 점수
  const infoY = boxY + boxSize + 32
  if (data.answer) {
    ctx.fillStyle = muted
    ctx.font = '700 12px Archivo, system-ui, sans-serif'
    ctx.fillText(data.practice ? '이 회차 정답' : '오늘의 단어', center - 62, infoY - 16)
    ctx.fillStyle = ink
    ctx.font = '900 26px Archivo, system-ui, sans-serif'
    ctx.fillText(data.answer, center - 62, infoY + 12)
  }
  ctx.fillStyle = muted
  ctx.font = '700 12px Archivo, system-ui, sans-serif'
  ctx.fillText('유사도', center + 62, infoY - 16)
  ctx.fillStyle = bandColor
  ctx.font = '900 34px Archivo, system-ui, sans-serif'
  ctx.fillText(String(data.score), center + 62, infoY + 14)

  // 구분선 + 순위
  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(28, infoY + 34)
  ctx.lineTo(W - 28, infoY + 34)
  ctx.stroke()

  ctx.fillStyle = ink
  ctx.font = '700 14px Archivo, system-ui, sans-serif'
  ctx.fillText(
    data.practice
      ? '지난 회차 기록 · 순위 미포함'
      : `${data.total}명 중 ${data.rank}등 · 상위 ${topPercent(data.rank, data.total)}%`,
    center,
    infoY + 60,
  )

  ctx.fillStyle = muted
  ctx.font = '700 11px Archivo, system-ui, sans-serif'
  ctx.fillText('D R A W M A N T L E . G A M E', center, infoY + 88)

  return c.toDataURL('image/png')
}

/** 내 그림 자랑 카드 */
export function ShareCard({ data }: { data: ShareData }) {
  const b = band(data.score)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const anchorRef = useRef<HTMLAnchorElement>(null)

  // 공유 시트가 뜨는 기기에서만 "공유하기" 로 부른다 — 데스크톱은 실제로 다운로드된다.
  const [canShare, setCanShare] = useState(false)
  useEffect(() => {
    const nav = navigator as Navigator & { canShare?: (d: { files?: File[] }) => boolean }
    const touchFirst = window.matchMedia?.('(pointer: coarse)').matches ?? false
    setCanShare(touchFirst && !!nav.canShare && !!nav.share)
  }, [])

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

      if (canShare && nav.canShare && nav.share) {
        try {
          const blob = await (await fetch(url)).blob()
          const file = new File([blob], filename, { type: 'image/png' })
          if (nav.canShare({ files: [file] })) {
            await nav.share({
              files: [file],
              title: `그맨틀 #${data.round}`,
              text: data.practice
                ? `그맨틀 #${data.round} · 내 그림 ${data.score}점`
                : `그맨틀 #${data.round} · 내 그림 ${data.score}점 · ${data.total}명 중 ${data.rank}등`,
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
  }, [canShare, data])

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

        <div className="mx-auto mt-5 aspect-square w-full max-w-[260px] border border-line bg-white">
          {data.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.thumb} alt="내 그림" className="h-full w-full object-contain" />
          ) : null}
        </div>

        <div className="mt-5 flex items-end justify-center gap-8">
          {data.answer && (
            <div>
              <div className="text-[11px] font-bold text-muted">
                {data.practice ? '이 회차 정답' : '오늘의 단어'}
              </div>
              <div className="font-exp text-[26px] font-black leading-tight">{data.answer}</div>
            </div>
          )}
          <div>
            <div className="text-[11px] font-bold text-muted">유사도</div>
            <div
              className="font-exp text-[34px] font-black leading-none"
              style={{ color: b.color }}
            >
              {data.score}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-line pt-3 text-[14px] font-bold">
          {data.practice
            ? '지난 회차 기록 · 순위 미포함'
            : `${data.total}명 중 ${data.rank}등 · 상위 ${topPercent(data.rank, data.total)}%`}
        </div>
        <div className="mt-[14px] text-[11px] font-bold tracking-[2px] text-muted">DRAWMANTLE.GAME</div>
      </div>

      <Btn className="mt-[14px] w-full" size="md" onClick={save} disabled={busy}>
        {busy ? '만드는 중…' : canShare ? '🖼️ 이미지 공유하기' : '🖼️ 이미지로 저장'}
      </Btn>
      {note && (
        <p className="mt-2 text-center text-[12px] text-muted" aria-live="polite">
          {note}
        </p>
      )}
      {/* eslint-disable-next-line jsx-a11y/anchor-has-content */}
      <a ref={anchorRef} className="hidden" aria-hidden />
    </div>
  )
}
