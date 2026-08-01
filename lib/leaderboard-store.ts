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

const zKey = (round: number) => `lb:${round}`
const nickKey = (round: number) => `lb:${round}:nick`
const thumbKey = (round: number) => `lb:${round}:thumb`
const attKey = (round: number) => `lb:${round}:att`

export type LbEntry = {
  rank: number
  nick: string
  score: number
  me: boolean
  thumb?: string
  /** 최고점 그림이 몇 번째 시도였는지 */
  attempt?: number
}
export type LbMe = { rank: number; score: number; nick: string; attempt?: number }
export type Leaderboard = { total: number; entries: LbEntry[]; me: LbMe | null }

export const isConfigured = redis !== null

/**
 * 리더보드 표시 이름을 설정한다. 중복 이름을 허용하므로 예약/검사 없이 그대로
 * 저장하고, 이미 제출한 기록이 있으면 그 회차 리더보드에도 즉시 반영된다.
 */
export async function setDisplayNick(round: number, playerId: string, nick: string): Promise<void> {
  if (!redis) return
  await redis.hset(nickKey(round), { [playerId]: nick })
}

/** 제출 1회 반영 — 기존 최고보다 높을 때만 갱신하고 순위/총원을 돌려준다. */
export async function submitScore(
  round: number,
  playerId: string,
  nick: string,
  score: number,
  thumb?: string,
  attempt?: number,
): Promise<{ rank: number; total: number }> {
  if (!redis) return { rank: 1, total: 1 }

  // 새 최고점일 때만 점수/썸네일/시도 횟수를 갱신(gt). 데이터가 작아 TTL 없이
  // 두어도 무료 용량에 수년치가 들어가고, 제출당 Redis 명령 수도 아낄 수 있다.
  const previous = await redis.zscore(zKey(round), playerId)
  const isNewBest = previous == null || score > Number(previous)

  await redis.zadd(zKey(round), { gt: true }, { score, member: playerId })
  await redis.hset(nickKey(round), { [playerId]: nick })
  if (isNewBest) {
    if (thumb) await redis.hset(thumbKey(round), { [playerId]: thumb })
    if (attempt) await redis.hset(attKey(round), { [playerId]: attempt })
  }

  const [rank, total] = await Promise.all([
    redis.zrevrank(zKey(round), playerId),
    redis.zcard(zKey(round)),
  ])
  return { rank: (rank ?? 0) + 1, total: total || 1 }
}

/** 결과 페이지용 — 상위 목록 + 총원 + 내 순위. withThumbs 는 정답을 맞힌 뒤에만
 * 켜서 남의 진짜 그림을 함께 내려준다(정답 유출 방지). */
export async function getLeaderboard(
  round: number,
  playerId?: string,
  opts: { withThumbs?: boolean; limit?: number } = {},
): Promise<Leaderboard> {
  if (!redis) return { total: 0, entries: [], me: null }

  const limit = opts.limit ?? 200

  const [raw, total, nickMap] = await Promise.all([
    redis.zrange(zKey(round), 0, limit - 1, { rev: true, withScores: true }) as Promise<
      (string | number)[]
    >,
    redis.zcard(zKey(round)),
    redis.hgetall(nickKey(round)) as Promise<Record<string, unknown> | null>,
  ])

  const nicks = nickMap ?? {}
  const nickOf = (id: string) => (nicks[id] != null ? String(nicks[id]) : '익명')

  const members: string[] = []
  const entries: LbEntry[] = []
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const member = String(raw[i])
    members.push(member)
    entries.push({
      rank: i / 2 + 1,
      nick: nickOf(member),
      score: Number(raw[i + 1]),
      me: !!playerId && member === playerId,
    })
  }

  // 표시되는 항목의 부가 정보만 골라 가져온다(전체 hgetall 대신 hmget → 가벼운 응답).
  // 시도 횟수는 항상, 썸네일은 정답을 맞힌 뒤에만.
  const pick = (raw: unknown, index: number, member: string): unknown =>
    Array.isArray(raw) ? raw[index] : (raw as Record<string, unknown> | null)?.[member]

  if (members.length) {
    const [rawThumbs, rawAtts] = await Promise.all([
      opts.withThumbs ? redis.hmget(thumbKey(round), ...members) : Promise.resolve(null),
      redis.hmget(attKey(round), ...members),
    ])
    for (let i = 0; i < entries.length; i++) {
      const thumb = pick(rawThumbs, i, members[i])
      if (thumb != null) entries[i].thumb = String(thumb)
      const att = pick(rawAtts, i, members[i])
      if (att != null && Number(att) > 0) entries[i].attempt = Number(att)
    }
  }

  let me: LbMe | null = null
  if (playerId) {
    const inTop = entries.find((e) => e.me)
    if (inTop) {
      me = { rank: inTop.rank, score: inTop.score, nick: inTop.nick, attempt: inTop.attempt }
    } else {
      const [rank, score, att] = await Promise.all([
        redis.zrevrank(zKey(round), playerId),
        redis.zscore(zKey(round), playerId),
        redis.hget(attKey(round), playerId),
      ])
      if (rank != null && score != null) {
        me = {
          rank: rank + 1,
          score: Number(score),
          nick: nickOf(playerId),
          attempt: att != null && Number(att) > 0 ? Number(att) : undefined,
        }
      }
    }
  }

  return { total: total || 0, entries, me }
}
