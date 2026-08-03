'use client'

import { useEffect, useState } from 'react'

import { Btn } from '@/components/ui'
import { GUESS_LIMIT } from '@/lib/rounds'

const RULES: [string, string][] = [
  ['01', '오늘의 단어가 무엇일지 상상해서 그림을 그려요. 단어는 알려주지 않고, 카테고리만 알려줘요.'],
  ['02', 'AI가 그림과 정답 단어의 유사도를 1~100으로 매겨줘요. 점수와 함께 "정답에 가까운 그림인지" 방향도 알려줘요.'],
  ['03', '몇 번이든 다시 그릴 수 있어요. 가장 높은 점수가 내 기록이 돼요.'],
  ['04', `감이 오면 단어를 입력해 맞혀요. 맞히기는 하루 ${GUESS_LIMIT}번까지예요.`],
  ['05', '맞히면 정답이 공개되고, 다른 사람들의 그림도 볼 수 있어요.'],
]

/** 홈의 "?" 버튼 — 게임 설명 다이얼로그 */
export function HowToPlayButton() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="게임 설명 보기"
        title="게임 설명"
        className="flex h-7 w-7 flex-none cursor-pointer items-center justify-center border border-line bg-card font-exp text-[14px] font-black text-ink active:translate-y-px"
      >
        ?
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ background: 'color-mix(in srgb, var(--ink) 35%, transparent)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="howto-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[80dvh] w-full max-w-[420px] animate-dm-pop overflow-y-auto border border-line bg-card p-7 shadow-block"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-extrabold tracking-[3px] text-accent">HOW TO PLAY</div>
                <h2 id="howto-title" className="mt-1 font-exp text-[24px] font-black leading-[1.2]">
                  그림으로 맞히는
                  <br />
                  하루 한 번 퍼즐
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="flex-none text-[13px] font-bold text-accent"
              >
                닫기 ✕
              </button>
            </div>

            <ol className="mt-5 flex flex-col gap-3 border-t border-line pt-4">
              {RULES.map(([n, text]) => (
                <li key={n} className="flex gap-3">
                  <span className="flex-none text-[13px] font-extrabold text-accent">{n}</span>
                  <span className="pretty text-[14px] leading-[1.5] text-muted">{text}</span>
                </li>
              ))}
            </ol>

            <p className="pretty mt-4 border-t border-line pt-4 text-[13px] leading-[1.5] text-muted">
              💡 그림 실력보다 <b className="text-ink">알아볼 수 있는 형태</b>가 중요해요. 매일 자정에
              새로운 단어로 바뀌어요.
            </p>

            <Btn size="sm" className="mt-5 w-full" onClick={() => setOpen(false)}>
              알겠어요
            </Btn>
          </div>
        </div>
      )}
    </>
  )
}
