/**
 * 공용 리더보드 저장소 — Upstash Redis.
 * 회차별로 sorted set(플레이어별 최고 점수)과 닉네임 해시를 둔다. 실제 참여자가
 * 제출할 때마다 누적되고, 봇/시드 데이터는 없다.
 *
 * 환경변수(UPSTASH_REDIS_REST_URL/TOKEN 또는 Vercel KV의 KV_REST_API_*)가 없으면
 * 저장 없이 안전하게 빈 결과를 돌려준다 — 로컬 개발에서 Redis 없이도 앱이 돈다.
 */

import { Redis } from '@upstash/redis'

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
const redis = url && token ? new Redis({ url, token }) : null

/** 90일 뒤 회차 데이터 자동 만료 — 저장소를 가볍게 유지한다. */
const ROUND_TTL_SECONDS = 60 * 60 * 24 * 90

const zKey = (round: number) => `lb:${round}`
const nickKey = (round: number) => `lb:${round}:nick`

export type LbEntry = { rank: number; nick: string; score: number; me: boolean }
export type LbMe = { rank: number; score: number; nick: string }
export type Leaderboard = { total: number; entries: LbEntry[]; me: LbMe | null }

export const isConfigured = redis !== null

/** 제출 1회 반영 — 기존 최고보다 높을 때만 갱신하고 순위/총원을 돌려준다. */
export async function submitScore(
  round: number,
  playerId: string,
  nick: string,
  score: number,
): Promise<{ rank: number; total: number }> {
  if (!redis) return { rank: 1, total: 1 }

  await redis.zadd(zKey(round), { gt: true }, { score, member: playerId })
  await redis.hset(nickKey(round), { [playerId]: nick })
  await Promise.all([
    redis.expire(zKey(round), ROUND_TTL_SECONDS),
    redis.expire(nickKey(round), ROUND_TTL_SECONDS),
  ])

  const [rank, total] = await Promise.all([
    redis.zrevrank(zKey(round), playerId),
    redis.zcard(zKey(round)),
  ])
  return { rank: (rank ?? 0) + 1, total: total || 1 }
}

/** 결과 페이지용 — 상위 목록 + 총원 + 내 순위. */
export async function getLeaderboard(
  round: number,
  playerId?: string,
  limit = 1000,
): Promise<Leaderboard> {
  if (!redis) return { total: 0, entries: [], me: null }

  const [raw, total, nickMap] = await Promise.all([
    redis.zrange(zKey(round), 0, limit - 1, { rev: true, withScores: true }) as Promise<
      (string | number)[]
    >,
    redis.zcard(zKey(round)),
    redis.hgetall(nickKey(round)) as Promise<Record<string, unknown> | null>,
  ])

  const nicks = nickMap ?? {}
  const nickOf = (id: string) => (nicks[id] != null ? String(nicks[id]) : '익명')

  const entries: LbEntry[] = []
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const member = String(raw[i])
    entries.push({
      rank: i / 2 + 1,
      nick: nickOf(member),
      score: Number(raw[i + 1]),
      me: !!playerId && member === playerId,
    })
  }

  let me: LbMe | null = null
  if (playerId) {
    const inTop = entries.find((e) => e.me)
    if (inTop) {
      me = { rank: inTop.rank, score: inTop.score, nick: inTop.nick }
    } else {
      const [rank, score] = await Promise.all([
        redis.zrevrank(zKey(round), playerId),
        redis.zscore(zKey(round), playerId),
      ])
      if (rank != null && score != null) {
        me = { rank: rank + 1, score: Number(score), nick: nickOf(playerId) }
      }
    }
  }

  return { total: total || 0, entries, me }
}
