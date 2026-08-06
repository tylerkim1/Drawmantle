'use client'

import { useEffect, useState } from 'react'

import { byScore } from '@/components/attempt-gallery'
import { band } from '@/lib/band'

type Gallery = { nick: string; drawings: { thumb: string; score: number }[] }

/** 리더보드에서 그림을 누르면 뜨는 — 그 사람의 이번 회차 그림 전체 */
export function GalleryDialog({
  round,
  targetId,
  nick,
  fallback,
  onClose,
}: {
  round: number
  targetId: string
  nick: string
  /** 서버 기록이 없을 때 대신 보여줄 그림들 (내 그림은 로컬에 남아 있다) */
  fallback?: { thumb: string; score: number }[]
  onClose: () => void
}) {
  const [data, setData] = useState<Gallery | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/gallery?round=${round}&id=${encodeURIComponent(targetId)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Gallery>) : null))
      .then((d) => {
        if (cancelled) return
        if (d) setData(d)
        else setFailed(true)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [round, targetId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const fromServer = data?.drawings ?? []
  // 서버 갤러리는 최근 MAX_GALLERY 장까지만 남는다. 내 그림은 로컬에 전부
  // 있으므로, 더 많이 들고 있는 쪽을 보여준다(그래야 21번째부터가 안 잘린다).
  const local = fallback ?? []
  const drawings = local.length > fromServer.length ? local : fromServer
  const ordered = byScore(drawings, (d) => d.score)
  const loading = !data && !failed && drawings.length === 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      style={{ background: 'color-mix(in srgb, var(--ink) 35%, transparent)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${nick}의 그림`}
      onClick={onClose}
    >
      <div
        className="max-h-[82dvh] w-full max-w-[520px] animate-dm-pop overflow-y-auto border border-line bg-card p-6 shadow-block"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[2px] text-muted">
              #{round} · 이번 회차 그림
            </div>
            <div className="mt-1 font-exp text-[20px] font-black">{data?.nick || nick}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex-none text-[13px] font-bold text-accent"
          >
            닫기 ✕
          </button>
        </div>

        {loading && <div className="py-12 text-center text-[14px] text-muted">불러오는 중…</div>}
        {!loading && drawings.length === 0 && (
          <div className="py-12 text-center text-[14px] text-muted">
            {failed ? '불러오지 못했어요' : '남아 있는 그림이 없어요'}
          </div>
        )}

        {drawings.length > 0 && (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {ordered.map(({ item: d, index }) => (
                <div key={index}>
                  <div className="relative aspect-square border border-line bg-paper">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={d.thumb}
                      alt={`${index + 1}번째 그림`}
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute left-0 top-0 bg-line px-[5px] py-px text-[10px] font-black text-card">
                      {index + 1}
                    </span>
                  </div>
                  <div
                    className="mt-1 text-center font-exp text-[15px] font-black"
                    style={{ color: band(d.score).color }}
                  >
                    {d.score}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
              유사도가 높은 순이에요. 번호는 몇 번째로 그렸는지 · 마지막 그림이 리더보드에 올라가요.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
