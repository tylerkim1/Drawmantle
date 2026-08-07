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
  /**
   * 내가 '정답 보기'를 눌러 정답을 확인한 회차인지.
   * 정답은 **맞히거나 직접 열어보거나** 둘 중 하나로만 공개된다 — 지난 회차라고
   * 저절로 보여주면, 다음에 그 회차를 풀어 보려던 사람의 재미를 뺏는다.
   */
  revealed?: boolean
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
  const k = key(state.round, mode)
  // 용량이 모자라면 통째로 저장에 실패해 시도 기록이 그대로 날아간다.
  // 점수·횟수는 지키고 오래된 그림부터 버리며 다시 시도한다 — 20장 넘게 그린
  // 회차에서 앞부분이 잘려 보이던 원인.
  let keep = state.history.length
  for (;;) {
    const trimmed =
      keep >= state.history.length
        ? state
        : { ...state, history: state.history.map((a, i) => (i < state.history.length - keep ? { ...a, thumb: undefined } : a)) }
    try {
      window.localStorage.setItem(k, JSON.stringify(trimmed))
      break
    } catch {
      if (keep <= 0) break
      keep = keep > 8 ? Math.floor(keep / 2) : 0
    }
  }
  window.dispatchEvent(new CustomEvent('drawmantle:changed', { detail: state.round }))
}

/** 이 회차의 정답을 열어 본다 — 되돌리지 않는다. */
export function revealRound(round: number, mode: Mode = 'normal') {
  writeRound({ ...readRound(round, mode), revealed: true }, mode)
}

/**
 * 리더보드에 표시할 내 닉네임. 아직 안 정했으면 '' 를 돌려준다
 * (닉네임 게이트가 입력을 받고, 홈에서 언제든 바꿀 수 있다).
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
export function readAllRounds(mode: Mode = 'normal'): Record<number, RoundState> {
  const out: Record<number, RoundState> = {}
  if (typeof window === 'undefined') return out
  const prefix = mode === 'rank' ? `${NS}:rank${RANK_EPOCH}:` : `${NS}:round:`
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (!k || !k.startsWith(prefix)) continue
      const n = Number(k.slice(prefix.length))
      if (Number.isFinite(n)) out[n] = readRound(n, mode)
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
