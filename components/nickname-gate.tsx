'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Btn } from '@/components/ui'
import { todayRound } from '@/lib/rounds'
import { getNickname, getPlayerId, setNickname, suggestNickname } from '@/lib/store'

/**
 * 닉네임 게이트 — 이미 이름이 있으면 그대로 통과(이어하기), 없으면 이름을 정하게
 * 한다. 이름은 전역 중복 불가이고 한 번 정하면 바꿀 수 없다.
 */
export function NicknameGate({ children }: { children: ReactNode }) {
  const [nick, setNick] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const existing = getNickname()
    setNick(existing || null)
    setReady(true)
    // 이미 이름이 있으면 오늘 회차에 조용히 재예약한다(등록부가 하루마다 초기화되므로
    // 오늘도 그 이름을 계속 쓰도록). 실패해도 그냥 진행한다.
    if (existing) {
      fetch('/api/nickname', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ round: todayRound(), playerId: getPlayerId(), nick: existing }),
      }).catch(() => {})
    }
  }, [])

  if (!ready) return <div className="min-h-[100dvh] bg-board" />
  if (nick) return <>{children}</>
  return <NicknameForm onDone={setNick} />
}

function NicknameForm({ onDone }: { onDone: (nick: string) => void }) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = async () => {
    const name = value.trim()
    if (name.length < 1 || name.length > 12) {
      setError('1~12자로 정해주세요')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/nickname', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ round: todayRound(), playerId: getPlayerId(), nick: name }),
      })
      const data = (await res.json().catch(() => null)) as
        | { ok: boolean; reason?: string }
        | null
      if (!res.ok || !data?.ok) {
        setError(data?.reason === 'taken' ? '이미 사용 중인 이름이에요' : '지금은 사용할 수 없어요')
        return
      }
      setNickname(name)
      onDone(name)
    } catch {
      setError('잠시 후 다시 시도해 주세요')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-board p-6">
      <div className="w-full max-w-[400px] border border-line bg-card p-8 shadow-block">
        <div className="text-[13px] font-bold tracking-[3px] text-accent">그맨틀</div>
        <h1 className="mt-2 font-exp text-[26px] font-black leading-[1.2]">닉네임을 정해주세요</h1>
        <p className="pretty mt-2 text-[14px] leading-[1.5] text-muted">
          리더보드에 표시될 이름이에요. <b className="text-ink">한 번 정하면 바꿀 수 없어요.</b>
        </p>

        <div className="mt-6 flex items-center border border-line bg-field px-4">
          <input
            ref={inputRef}
            value={value}
            maxLength={12}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
            }}
            placeholder="이름 (최대 12자)"
            autoComplete="off"
            spellCheck={false}
            aria-label="닉네임 입력"
            className="w-full flex-1 border-0 bg-transparent py-[16px] font-sans text-[18px] font-bold text-ink outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setValue(suggestNickname())
            setError(null)
          }}
          className="mt-2 text-[12px] font-bold text-accent"
        >
          🎲 랜덤 추천
        </button>

        {error && <p className="mt-3 text-[13px] font-bold text-accent">{error}</p>}

        <Btn className="mt-5 w-full" onClick={submit} disabled={busy || !value.trim()}>
          {busy ? '확인 중…' : '이 이름으로 시작'}
        </Btn>
      </div>
    </div>
  )
}
