/**
 * 목업 리더보드.
 * 서버(/api/score)와 결과 페이지가 같은 함수를 쓰므로 순위/총원이 항상 일치한다.
 * 회차를 시드로 쓰는 결정론적 PRNG — 새로고침해도 남의 기록은 변하지 않는다.
 */

import { band } from './band'
import { sketchForScore } from './sketches'

export type Entry = {
  rank: number
  nick: string
  score: number
  d: string
  me: boolean
  /** 내 기록일 때만 — 실제로 그린 그림의 dataURL */
  thumb?: string
}

/** 오늘 참여자 수 (나 포함). 시안의 214명. */
export const TOTAL_PLAYERS = 214

export const NICK_ADJ = [
  '붓끝의', '느긋한', '심심한', '조용한', '배고픈', '멍때리는', '춤추는', '조급한',
  '낮잠 자는', '수줍은', '성난', '엉뚱한', '바쁜', '노래하는', '헤엄치는', '달리는',
  '졸린', '다정한', '까칠한', '용감한', '골똘한', '뒹구는', '기웃대는', '휘파람 부는',
]
export const NICK_ANI = [
  '현자', '여우', '고래', '두더지', '참새', '곰', '문어', '수달', '사슴', '너구리',
  '고슴도치', '펭귄', '올빼미', '도마뱀', '기린', '다람쥐', '물범', '알파카', '판다', '토끼',
  '해파리', '개미', '살쾡이', '까치',
]

/** mulberry32 */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 시안 상위 구간 고정값 — 6a 시상대가 보드와 같은 그림으로 뜨도록. */
const FIXED_TOP = [
  { nick: '붓끝의 현자17', score: 96 },
  { nick: '느긋한 여우88', score: 93 },
  { nick: '심심한 고래03', score: 89 },
  { nick: '조용한 두더지51', score: 84 },
  { nick: '배고픈 참새29', score: 80 },
  { nick: '멍때리는 곰7', score: 77 },
  { nick: '춤추는 문어64', score: 73 },
  { nick: '낮잠 자는 사슴12', score: 64 },
  { nick: '수줍은 너구리45', score: 59 },
]

const botCache = new Map<number, { nick: string; score: number }[]>()

/**
 * 나를 제외한 봇 213명의 점수 목록 (내림차순).
 * 상위 7명이 68점보다 높게 고정돼 있어 시안의 "68점 = 8등" 이 그대로 재현된다.
 */
export function botScores(round: number): { nick: string; score: number }[] {
  const cached = botCache.get(round)
  if (cached) return cached

  const rand = rng(round * 7919 + 13)
  const bots = FIXED_TOP.map((b) => ({ ...b }))

  const used = new Set(bots.map((b) => b.nick))
  while (bots.length < TOTAL_PLAYERS - 1) {
    let nick = ''
    do {
      nick = `${NICK_ADJ[Math.floor(rand() * NICK_ADJ.length)]} ${
        NICK_ANI[Math.floor(rand() * NICK_ANI.length)]
      }${Math.floor(rand() * 300) + 1}`
    } while (used.has(nick))
    used.add(nick)

    // 대부분 30~62 구간에 몰리고 가끔 낮게 — 종형에 가깝게 흔든다.
    const base = 8 + Math.floor((rand() + rand() + rand()) * 20)
    bots.push({ nick, score: Math.min(62, Math.max(3, base)) })
  }

  bots.sort((a, b) => b.score - a.score)
  botCache.set(round, bots)
  return bots
}

/** 내 점수의 순위 (동점이면 내가 뒤). */
export function rankFor(round: number, myScore: number): { rank: number; total: number } {
  const bots = botScores(round)
  let above = 0
  for (const b of bots) {
    if (b.score > myScore) above++
    else break // 정렬돼 있으므로 조기 종료
  }
  return { rank: above + 1, total: TOTAL_PLAYERS }
}

/** 결과 페이지용 전체 목록 — 내 기록을 제자리에 끼워 넣는다. */
export function fullLeaderboard(
  round: number,
  me: { score: number; nick?: string; thumb?: string } | null,
): Entry[] {
  const bots = botScores(round).map((b) => ({ ...b, me: false as const }))
  const rows: { nick: string; score: number; me: boolean; thumb?: string }[] = [...bots]

  if (me) {
    const { rank } = rankFor(round, me.score)
    rows.splice(rank - 1, 0, {
      nick: me.nick || '나',
      score: me.score,
      me: true,
      thumb: me.thumb,
    })
  }

  return rows.map((r, i) => ({
    rank: i + 1,
    nick: r.nick,
    score: r.score,
    d: sketchForScore(r.score),
    me: r.me,
    thumb: r.thumb,
  }))
}

export function entryBand(score: number) {
  return band(score)
}

export const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }
