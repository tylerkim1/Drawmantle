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

export type LbEntry = { rank: number; nick: string; score: number; me: boolean; thumb?: string }
export type LbMe = { rank: number; score: number; nick: string }
export type Leaderboard = { total: number; entries: LbEntry[]; me: LbMe | null }

export const isConfigured = redis !== null

/** 대소문자·공백 차이는 같은 이름으로 본다. */
function normalizeNick(nick: string): string {
  return nick.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * 닉네임을 해당 회차(=하루) 안에서 예약한다. 등록부가 회차별이라 하루가 지나면
 * 같은 이름을 다시 쓸 수 있다. HSETNX 로 원자적으로 선점하므로 같은 날 중복은
 * 불가능하고, 이미 자신이 가진 이름이면 성공으로 본다. Redis 미설정 시엔 통과.
 */
export async function claimNickname(
  round: number,
  playerId: string,
  nick: string,
): Promise<{ ok: boolean; reason?: 'taken' }> {
  if (!redis) return { ok: true }
  const key = `nick:owner:${round}`
  const norm = normalizeNick(nick)
  const claimed = await redis.hsetnx(key, norm, playerId)
  if (!claimed) {
    const owner = await redis.hget(key, norm)
    if (String(owner) !== playerId) return { ok: false, reason: 'taken' }
  }
  // 이미 제출한 기록이 있어도 리더보드 표시 이름이 즉시 새 이름으로 바뀌도록
  // 예약 성공 시 그 회차의 닉네임 해시도 같이 갱신한다.
  await redis.hset(nickKey(round), { [playerId]: nick })
  return { ok: true }
}

/** 제출 1회 반영 — 기존 최고보다 높을 때만 갱신하고 순위/총원을 돌려준다. */
export async function submitScore(
  round: number,
  playerId: string,
  nick: string,
  score: number,
  thumb?: string,
): Promise<{ rank: number; total: number }> {
  if (!redis) return { rank: 1, total: 1 }

  // 새 최고점일 때만 점수/썸네일을 갱신(gt). 데이터가 작아 TTL 없이 두어도 무료
  // 용량에 수년치가 들어가고, 제출당 Redis 명령 수도 아낄 수 있다.
  const previous = await redis.zscore(zKey(round), playerId)
  const isNewBest = previous == null || score > Number(previous)

  await redis.zadd(zKey(round), { gt: true }, { score, member: playerId })
  await redis.hset(nickKey(round), { [playerId]: nick })
  if (thumb && isNewBest) {
    await redis.hset(thumbKey(round), { [playerId]: thumb })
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

  // 표시되는 항목의 썸네일만 골라 가져온다(전체 hgetall 대신 hmget → 가벼운 응답).
  if (opts.withThumbs && members.length) {
    const rawThumbs = await redis.hmget(thumbKey(round), ...members)
    for (let i = 0; i < entries.length; i++) {
      const value = Array.isArray(rawThumbs)
        ? rawThumbs[i]
        : (rawThumbs as Record<string, unknown> | null)?.[members[i]]
      if (value != null) entries[i].thumb = String(value)
    }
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
