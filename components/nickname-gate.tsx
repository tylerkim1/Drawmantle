'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Btn } from '@/components/ui'
import { todayRound } from '@/lib/rounds'
import { getNickname, getPlayerId, setNickname, suggestNickname } from '@/lib/store'

/**
 * 닉네임 게이트 — 이미 이름이 있으면 그대로 통과(이어하기), 없으면 이름을 정하게
 * 한다. 중복 이름은 허용하며, 홈의 "닉네임 바꾸기"로 언제든 재설정할 수 있다.
 */
export function NicknameGate({ children }: { children: ReactNode }) {
  const [nick, setNick] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const existing = getNickname()
    setNick(existing || null)
    setReady(true)
    // 이미 이름이 있으면 오늘 회차 리더보드의 표시 이름을 동기화해 둔다.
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
    // 중복 이름 허용 — 서버 반영(리더보드 표시 이름)은 시도하되 실패해도 진행한다.
    fetch('/api/nickname', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ round: todayRound(), playerId: getPlayerId(), nick: name }),
    }).catch(() => {})
    setNickname(name)
    onDone(name)
    setBusy(false)
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-board p-6">
      <div className="w-full max-w-[400px] border border-line bg-card p-8 shadow-block">
        <div className="text-[13px] font-bold tracking-[3px] text-accent">그맨틀</div>
        <h1 className="mt-2 font-exp text-[26px] font-black leading-[1.2]">닉네임을 정해주세요</h1>
        <p className="pretty mt-2 text-[14px] leading-[1.5] text-muted">
          리더보드에 표시될 이름이에요. 나중에 홈 화면에서 바꿀 수 있어요.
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
