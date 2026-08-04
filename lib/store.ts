'use client'

/** 회차별 플레이 기록 — localStorage. 서버가 없으므로 진행 상황은 전부 로컬. */

import { useCallback, useEffect, useState } from 'react'

import { NICK_ADJ, NICK_ANI } from './leaderboard'
import { RANK_EPOCH } from './rank'

export type Attempt = { score: number; rank: number; total: number; at: number; thumb?: string }

export type RoundState = {
  round: number
  attempts: number
  best: number
  bestRank: number
  total: number
  history: Attempt[]
  solved: boolean
  /** 최고점 그림의 썸네일 dataURL */
  thumb?: string
  /** 마지막으로 제출한 그림 — 리더보드 대표 그림 */
  lastThumb?: string
  /** 열어본 단어 힌트 인덱스(1 = 글자 수) — 연 것만 계속 보인다. */
  hintsOpened?: number[]
  /** 이 회차에 사용한 단어 맞히기 횟수 (하루 GUESS_LIMIT회 제한) */
  guesses?: number
}

const NS = 'drawmantle:v1'

/**
 * 랭크 모드는 기록을 완전히 따로 둔다 — 단어도 리더보드도 다르기 때문.
 * 키에 RANK_EPOCH 가 들어가 있어, 규칙이 바뀌면 이전 랭크 기록은 무효가 된다.
 */
export type Mode = 'normal' | 'rank'
const key = (round: number, mode: Mode = 'normal') =>
  mode === 'rank' ? `${NS}:rank${RANK_EPOCH}:${round}` : `${NS}:round:${round}`

export function emptyRound(round: number): RoundState {
  return { round, attempts: 0, best: 0, bestRank: 0, total: 0, history: [], solved: false }
}

export function readRound(round: number, mode: Mode = 'normal'): RoundState {
  if (typeof window === 'undefined') return emptyRound(round)
  try {
    const raw = window.localStorage.getItem(key(round, mode))
    if (!raw) return emptyRound(round)
    const parsed = JSON.parse(raw) as Partial<RoundState>
    return { ...emptyRound(round), ...parsed, round }
  } catch {
    return emptyRound(round)
  }
}

export function writeRound(state: RoundState, mode: Mode = 'normal') {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key(state.round, mode), JSON.stringify(state))
  } catch {
    // 용량 초과 등 — 저장 실패해도 플레이는 계속된다.
  }
  window.dispatchEvent(new CustomEvent('drawmantle:changed', { detail: state.round }))
}

/**
 * 리더보드에 표시할 내 닉네임. 한 번 정하면 바꿀 수 없고 계속 쓴다.
 * 아직 안 정했으면 '' 를 돌려준다(닉네임 게이트가 입력을 받는다).
 */
export function getNickname(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(`${NS}:nick`) ?? ''
  } catch {
    return ''
  }
}

/** 닉네임 저장. */
export function setNickname(nick: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${NS}:nick`, nick)
  } catch {
    /* 저장 실패해도 진행은 계속 */
  }
}

/** 닉네임 재설정용 — 지우면 그리기 페이지의 닉네임 게이트가 다시 묻는다. */
export function clearNickname() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(`${NS}:nick`)
  } catch {
    /* noop */
  }
}

/** 입력창의 "랜덤 추천" 버튼용 — 예전 자동 닉네임과 같은 형식. */
export function suggestNickname(): string {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
  return `${pick(NICK_ADJ)} ${pick(NICK_ANI)}${Math.floor(Math.random() * 300) + 1}`
}

export function useNickname(): string {
  const [nick, setNick] = useState('')
  useEffect(() => setNick(getNickname()), [])
  return nick
}

/**
 * 브라우저별 고정 플레이어 ID. 공용 리더보드에서 같은 사람의 여러 시도를 하나로
 * 묶어 최고 점수만 남기는 데 쓴다. (닉네임과 달리 화면에 보이지 않는다.)
 */
export function getPlayerId(): string {
  if (typeof window === 'undefined') return ''
  try {
    let id = window.localStorage.getItem(`${NS}:pid`)
    if (!id) {
      id = crypto.randomUUID()
      window.localStorage.setItem(`${NS}:pid`, id)
    }
    return id
  } catch {
    return ''
  }
}

/** 아카이브용 — 저장된 회차 전부 */
export function readAllRounds(): Record<number, RoundState> {
  const out: Record<number, RoundState> = {}
  if (typeof window === 'undefined') return out
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (!k || !k.startsWith(`${NS}:round:`)) continue
      const n = Number(k.slice(`${NS}:round:`.length))
      if (Number.isFinite(n)) out[n] = readRound(n)
    }
  } catch {
    /* noop */
  }
  return out
}

/**
 * 회차 상태 훅.
 * SSR 에서는 빈 상태를 돌려주고 마운트 후 localStorage 값을 읽는다(하이드레이션 불일치 방지).
 * `ready` 가 false 인 동안은 스켈레톤을 그리면 된다.
 */
export function useRoundState(round: number, mode: Mode = 'normal') {
  const [state, setState] = useState<RoundState>(() => emptyRound(round))
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setState(readRound(round, mode))
    setReady(true)
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail === round) setState(readRound(round, mode))
    }
    window.addEventListener('drawmantle:changed', onChange)
    return () => window.removeEventListener('drawmantle:changed', onChange)
  }, [round, mode])

  /**
   * 저장 → 상태 반영 순서로 동기 처리한다.
   * setState 업데이터 안에서 저장하면 (정답 직후 라우팅처럼) 업데이터가 실행되기 전에
   * 언마운트될 때 기록이 통째로 날아간다. 진실의 출처는 localStorage 쪽에 둔다.
   */
  const update = useCallback(
    (fn: (prev: RoundState) => RoundState) => {
      const next = fn(readRound(round, mode))
      writeRound(next, mode)
      setState(next)
    },
    [round, mode],
  )

  return { state, ready, update }
}

/** 제출 1회 반영 — 최고점/썸네일 갱신 포함 */
export function applyAttempt(
  prev: RoundState,
  result: { score: number; rank: number; total: number },
  thumb?: string,
): RoundState {
  const isBest = result.score > prev.best
  return {
    ...prev,
    attempts: prev.attempts + 1,
    best: isBest ? result.score : prev.best,
    bestRank: isBest ? result.rank : prev.bestRank,
    total: result.total,
    // 시도마다 그림을 남겨 "이번 회차 내 그림들"을 볼 수 있게 한다.
    history: [...prev.history, { ...result, at: Date.now(), thumb }],
    thumb: isBest && thumb ? thumb : prev.thumb,
    // 리더보드에 걸리는 대표 그림은 마지막에 그린 그림이다.
    lastThumb: thumb ?? prev.lastThumb,
  }
}
