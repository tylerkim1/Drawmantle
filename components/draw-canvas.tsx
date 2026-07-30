'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type MutableRefObject,
} from 'react'

import { cx } from '@/lib/cx'
import type { DrawFeatures } from '@/lib/features'

/* 시안 initCanvas() 의 구조를 그대로 따르되
   - 마우스/터치 → Pointer Events 로 통합 (스타일러스 포함)
   - 지우개는 배경색 덧칠 대신 destination-out → 캔버스 아래 모눈이 그대로 보인다
   위 두 가지만 바꿨다. */

export type Point = { x: number; y: number }
export type Stroke = { w: number; erase: boolean; pts: Point[] }

/** 내부 해상도. CSS 크기와 무관하게 항상 760×760 좌표계로 저장한다. */
export const CANVAS_SIZE = 760

export type PenWidth = 1 | 2 | 3
export type Tool = 'pen' | 'eraser'

/** 시안의 width*7 배율 */
export const STROKE_PX: Record<PenWidth, number> = { 1: 7, 2: 14, 3: 21 }

export type DrawCanvasHandle = {
  undo: () => void
  clear: () => void
  isEmpty: () => boolean
  features: () => DrawFeatures
  thumbnail: (size?: number) => string
  modelImage: (size?: number) => string
  redraw: () => void
}

type Props = {
  /** 획 배열은 부모가 소유한다 — 화면 전환(피드백/단어 입력)에도 그림이 유지되도록. */
  strokesRef: MutableRefObject<Stroke[]>
  tool: Tool
  width: PenWidth
  /** 테마가 바뀌면 잉크 색을 다시 읽어 redraw */
  theme: string
  onChange?: (strokeCount: number) => void
  className?: string
}

function readInk(el: HTMLElement): string {
  const v = getComputedStyle(el).getPropertyValue('--ink').trim()
  return v || '#161514'
}

function readPaper(el: HTMLElement): string {
  const v = getComputedStyle(el).getPropertyValue('--paper').trim()
  return v || '#ffffff'
}

/** 픽셀 스캔용 저해상도 오프스크린 — 지우개까지 반영된 실제 결과를 잰다. */
const SCAN = 96

export const DrawCanvas = forwardRef<DrawCanvasHandle, Props>(function DrawCanvas(
  { strokesRef, tool, width, theme, onChange, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const scanRef = useRef<HTMLCanvasElement | null>(null)

  // 포인터 핸들러가 항상 최신 도구를 보도록 ref 로 미러링 (리스너 재등록 방지)
  const toolRef = useRef(tool)
  const widthRef = useRef(width)
  toolRef.current = tool
  widthRef.current = width

  const notify = useCallback(() => {
    onChange?.(strokesRef.current.length)
  }, [onChange, strokesRef])

  const redraw = useCallback(() => {
    const c = canvasRef.current
    const ctx = ctxRef.current
    if (!c || !ctx) return

    const ink = readInk(c)
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (const s of strokesRef.current) {
      if (!s.pts.length) continue
      ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'
      ctx.strokeStyle = s.erase ? 'rgba(0,0,0,1)' : ink
      ctx.lineWidth = s.w
      ctx.beginPath()
      ctx.moveTo(s.pts[0].x, s.pts[0].y)
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y)
      // 점 하나만 찍은 획도 보이도록
      if (s.pts.length === 1) ctx.lineTo(s.pts[0].x + 0.1, s.pts[0].y + 0.1)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }, [strokesRef])

  /** 알파 채널로 실제 그려진 영역을 잰다 (지우개 반영). */
  const scan = useCallback(() => {
    const c = canvasRef.current
    if (!c) return null
    let s = scanRef.current
    if (!s) {
      s = document.createElement('canvas')
      s.width = SCAN
      s.height = SCAN
      scanRef.current = s
    }
    const sctx = s.getContext('2d', { willReadFrequently: true })
    if (!sctx) return null

    sctx.clearRect(0, 0, SCAN, SCAN)
    sctx.drawImage(c, 0, 0, SCAN, SCAN)
    const { data } = sctx.getImageData(0, 0, SCAN, SCAN)

    let count = 0
    let minX = SCAN
    let minY = SCAN
    let maxX = -1
    let maxY = -1
    let sumX = 0
    let sumY = 0

    for (let y = 0; y < SCAN; y++) {
      for (let x = 0; x < SCAN; x++) {
        if (data[(y * SCAN + x) * 4 + 3] < 24) continue
        count++
        sumX += x
        sumY += y
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }

    if (count === 0) return { count: 0, coverage: 0, aspect: 1, cx: 0.5, cy: 0.5 }

    const w = maxX - minX + 1
    const h = maxY - minY + 1
    return {
      count,
      coverage: (w * h) / (SCAN * SCAN),
      aspect: w / h,
      cx: sumX / count / SCAN,
      cy: sumY / count / SCAN,
    }
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      redraw,
      undo() {
        if (strokesRef.current.length) {
          strokesRef.current.pop()
          redraw()
          notify()
        }
      },
      clear() {
        strokesRef.current = []
        redraw()
        notify()
      },
      isEmpty() {
        // 그렸다가 전부 지운 경우도 빈 캔버스로 친다.
        const s = scan()
        return !s || s.count === 0
      },
      features(): DrawFeatures {
        const pen = strokesRef.current.filter((s) => !s.erase)
        let points = 0
        let ink = 0
        for (const s of pen) {
          points += s.pts.length
          for (let i = 1; i < s.pts.length; i++) {
            ink += Math.hypot(s.pts[i].x - s.pts[i - 1].x, s.pts[i].y - s.pts[i - 1].y)
          }
        }
        const s = scan()
        return {
          strokes: s && s.count === 0 ? 0 : pen.length,
          points,
          ink,
          coverage: s?.coverage ?? 0,
          aspect: s?.aspect ?? 1,
          cx: s?.cx ?? 0.5,
          cy: s?.cy ?? 0.5,
        }
      },
      thumbnail(size = 200) {
        const c = canvasRef.current
        const out = document.createElement('canvas')
        out.width = size
        out.height = size
        const octx = out.getContext('2d')
        if (!octx || !c) return ''
        octx.fillStyle = readPaper(c)
        octx.fillRect(0, 0, size, size)
        octx.drawImage(c, 0, 0, size, size)
        return out.toDataURL('image/png')
      },
      modelImage(size = 224) {
        const out = document.createElement('canvas')
        out.width = size
        out.height = size
        const octx = out.getContext('2d')
        if (!octx) return ''

        // 테마와 무관한 모델 입력을 만든다. 항상 흰 배경, 검은 펜, 흰 지우개다.
        const scale = size / CANVAS_SIZE
        octx.fillStyle = '#ffffff'
        octx.fillRect(0, 0, size, size)
        octx.lineCap = 'round'
        octx.lineJoin = 'round'

        for (const stroke of strokesRef.current) {
          if (!stroke.pts.length) continue
          octx.strokeStyle = stroke.erase ? '#ffffff' : '#000000'
          octx.lineWidth = Math.max(1, stroke.w * scale)
          octx.beginPath()
          octx.moveTo(stroke.pts[0].x * scale, stroke.pts[0].y * scale)
          for (let i = 1; i < stroke.pts.length; i++) {
            octx.lineTo(stroke.pts[i].x * scale, stroke.pts[i].y * scale)
          }
          if (stroke.pts.length === 1) {
            octx.lineTo((stroke.pts[0].x + 0.1) * scale, (stroke.pts[0].y + 0.1) * scale)
          }
          octx.stroke()
        }

        return out.toDataURL('image/png')
      },
    }),
    [notify, redraw, scan, strokesRef],
  )

  // 초기화 + 포인터 바인딩 (마운트 1회)
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    c.width = CANVAS_SIZE
    c.height = CANVAS_SIZE
    ctxRef.current = c.getContext('2d')
    redraw()

    let cur: Stroke | null = null

    const pos = (e: PointerEvent): Point => {
      const r = c.getBoundingClientRect()
      return {
        x: ((e.clientX - r.left) * c.width) / r.width,
        y: ((e.clientY - r.top) * c.height) / r.height,
      }
    }

    const down = (e: PointerEvent) => {
      if (e.button !== undefined && e.button > 0) return // 우클릭 무시
      e.preventDefault()
      c.setPointerCapture(e.pointerId)
      cur = {
        w: STROKE_PX[widthRef.current],
        erase: toolRef.current === 'eraser',
        pts: [pos(e)],
      }
      strokesRef.current.push(cur)
      redraw()
      notify()
    }

    const move = (e: PointerEvent) => {
      if (!cur) return
      e.preventDefault()
      // 고빈도 포인터에서 선이 각지지 않도록 병합 이벤트까지 반영
      const batch = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]
      for (const ev of batch.length ? batch : [e]) cur.pts.push(pos(ev))
      redraw()
    }

    const up = (e: PointerEvent) => {
      if (!cur) return
      cur = null
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId)
    }

    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    window.addEventListener('pointerup', up)

    return () => {
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
      window.removeEventListener('pointerup', up)
    }
    // redraw/notify 는 안정적인 useCallback — 마운트 시 1회만 바인딩한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 테마 전환 시 잉크 색 다시 적용
  useEffect(() => {
    redraw()
  }, [theme, redraw])

  return (
    <canvas
      ref={canvasRef}
      aria-label="그림 캔버스"
      role="img"
      className={cx('absolute inset-0 h-full w-full cursor-crosshair', className)}
    />
  )
})
