/**
 * 공용 리더보드 저장소 — Upstash Redis.
 * 회차별로 sorted set(플레이어별 최고 점수)과 닉네임 해시를 둔다. 실제 참여자가
 * 제출할 때마다 누적되고, 봇/시드 데이터는 없다.
 *
 * 환경변수(UPSTASH_REDIS_REST_URL/TOKEN 또는 Vercel KV의 KV_REST_API_*)가 없으면
 * 저장 없이 안전하게 빈 결과를 돌려준다 — 로컬 개발에서 Redis 없이도 앱이 돈다.
 */

import { createHash } from 'node:crypto'

import { Redis } from '@upstash/redis'

import {
  PLACEMENT_ROUNDS,
  RANK_EPOCH,
  RANK_HINT_UNLOCK,
  RANK_SKETCH_UNLOCK,
  dailyPerformance,
  ratingFrom,
} from '@/lib/rank'

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
const redis = url && token ? new Redis({ url, token }) : null

const zKey = (round: number) => `lb:${round}`
const nickKey = (round: number) => `lb:${round}:nick`
const thumbKey = (round: number) => `lb:${round}:thumb`
const attKey = (round: number) => `lb:${round}:att`
const solvedKey = (round: number) => `lb:${round}:solved`
/** 회차별·플레이어별 그림 목록 (제출 순서대로, 최대 MAX_GALLERY 장) */
const galleryKey = (round: number, playerId: string) => `lb:${round}:g:${playerId}`

/* ── 랭크 모드 ────────────────────────────────────────────────
   레이팅은 매일 성적 쪽으로 한 걸음씩 움직인다. 회차별 확정 성적을 저장해 두고
   같은 회차를 다시 계산할 때는 그 걸음을 되돌린 뒤 다시 밟으므로, 몇 번을
   갱신해도 결과가 같다.
   ──────────────────────────────────────────────────────────── */
// 키에 RANK_EPOCH 가 들어가므로, 규칙이 바뀌면 이전 랭크 기록은 통째로 무효가 된다.
const RK = `rk${RANK_EPOCH}`

/** 플레이어별 회차 성적 { 회차: 성적 } — 레이팅은 여기서 매번 다시 계산한다. */
const rankPerfKey = (playerId: string) => `${RK}:perf:${playerId}`
const rankRatingKey = () => `${RK}:rating`
const rankRoundsKey = () => `${RK}:rounds`
const rankZKey = () => `${RK}:total`
const rankNickKey = () => `${RK}:nick`
const reactCountKey = (round: number) => `lb:${round}:rc`
const reactVoterKey = (round: number, voterPub: string) => `lb:${round}:rv:${voterPub}`

export type ReactionType = 'like' | 'wow'
export const REACTION_TYPES: ReactionType[] = ['like', 'wow']

/**
 * 한 사람의 회차 갤러리에 보관할 그림 수 상한.
 * 20 장은 열심히 그리는 사람에게 너무 빨리 찼다 — 21번째부터 앞이 잘려 나갔다.
 * 썸네일 한 장이 120px PNG(수 KB)라 60 장이어도 한 사람당 수백 KB 수준이다.
 */
const MAX_GALLERY = 60

/**
 * playerId 는 점수 제출·닉네임 변경에 쓰이는 비밀값이므로 절대 노출하지 않는다.
 * 리더보드에는 반응(좋아요) 대상 지목용으로 짧은 해시만 내려보낸다.
 */
export function publicId(playerId: string): string {
  return createHash('sha256').update(playerId).digest('hex').slice(0, 12)
}

export type LbEntry = {
  rank: number
  /** 반응 대상 지목용 공개 ID (playerId 해시) */
  id: string
  nick: string
  score: number
  me: boolean
  thumb?: string
  /** 최고점 그림이 몇 번째 시도였는지 */
  attempt?: number
  /** 이 사람이 오늘의 단어를 맞혔는지 */
  solved?: boolean
  like?: number
  wow?: number
}
export type LbMe = {
  rank: number
  score: number
  nick: string
  attempt?: number
  /** 그 회차 **당일에** 정답을 맞혔는지. 나중에 연습으로 맞힌 건 여기 안 잡힌다. */
  solved?: boolean
}
export type Leaderboard = {
  total: number
  entries: LbEntry[]
  me: LbMe | null
  /** 보는 사람이 이미 누른 반응 — "targetId:type" 목록 */
  myReactions?: string[]
}

export const isConfigured = redis !== null

/**
 * 리더보드 표시 이름을 설정한다. 중복 이름을 허용하므로 예약/검사 없이 그대로
 * 저장하고, 이미 제출한 기록이 있으면 그 회차 리더보드에도 즉시 반영된다.
 */
export async function setDisplayNick(round: number, playerId: string, nick: string): Promise<void> {
  if (!redis) return
  await redis.hset(nickKey(round), { [playerId]: nick })
}

/**
 * 제출 1회 반영. 순위 점수는 최고점(gt)을 쓰지만, 리더보드에 걸리는 대표 그림은
 * **마지막에 그린 그림**이다 — 그 그림으로 단어를 맞힌 셈이기 때문. 제출한 그림은
 * 회차 갤러리에도 순서대로 쌓아 다른 사람이 전부 볼 수 있게 한다.
 */
export async function submitScore(
  round: number,
  playerId: string,
  nick: string,
  score: number,
  thumb?: string,
  attempt?: number,
): Promise<{ rank: number; total: number; best: number }> {
  if (!redis) return { rank: 1, total: 1, best: score }

  // 데이터가 작아 TTL 없이 두어도 무료 용량에 수년치가 들어간다.
  await redis.zadd(zKey(round), { gt: true }, { score, member: playerId })
  await redis.hset(nickKey(round), { [playerId]: nick })
  if (thumb) {
    await redis.hset(thumbKey(round), { [playerId]: thumb })
    await redis.rpush(galleryKey(round, playerId), JSON.stringify({ thumb, score }))
    await redis.ltrim(galleryKey(round, playerId), -MAX_GALLERY, -1)
  }
  if (attempt) await redis.hset(attKey(round), { [playerId]: attempt })

  const [rank, total, best] = await Promise.all([
    redis.zrevrank(zKey(round), playerId),
    redis.zcard(zKey(round)),
    redis.zscore(zKey(round), playerId),
  ])
  return { rank: (rank ?? 0) + 1, total: total || 1, best: Number(best) || score }
}

/** 랭크 재계산에 필요한 그 회차의 내 성적 (최고 점수·시도 횟수). */
export async function getRoundStats(
  round: number,
  playerId: string,
): Promise<{ best: number; attempts: number }> {
  if (!redis) return { best: 0, attempts: 0 }
  const [best, attempts] = await Promise.all([
    redis.zscore(zKey(round), playerId),
    redis.hget(attKey(round), playerId),
  ])
  return { best: Number(best) || 0, attempts: Number(attempts) || 0 }
}

/**
 * 공개 ID로 그 사람의 이번 회차 그림 전체를 가져온다(제출 순서대로).
 * 정답을 맞힌 사람만 볼 수 있도록 호출부에서 통제한다.
 */
export async function getGallery(
  round: number,
  targetId: string,
): Promise<{ nick: string; drawings: { thumb: string; score: number }[] }> {
  if (!redis) return { nick: '', drawings: [] }

  // 공개 ID는 해시라 역산이 안 되므로, 그 회차 참가자 중에서 해시가 맞는 사람을 찾는다.
  const members = (await redis.zrange(zKey(round), 0, -1)) as string[]
  const owner = members.find((m) => publicId(m) === targetId)
  if (!owner) return { nick: '', drawings: [] }

  const [raw, nick] = await Promise.all([
    redis.lrange(galleryKey(round, owner), 0, -1) as Promise<unknown[]>,
    redis.hget(nickKey(round), owner),
  ])

  const drawings = raw
    .map((item) => {
      try {
        const parsed = typeof item === 'string' ? JSON.parse(item) : (item as Record<string, unknown>)
        const thumb = typeof parsed?.thumb === 'string' ? parsed.thumb : null
        return thumb ? { thumb, score: Number(parsed.score) || 0 } : null
      } catch {
        return null
      }
    })
    .filter((d): d is { thumb: string; score: number } => d !== null)

  return { nick: nick != null ? String(nick) : '익명', drawings }
}

/** 정답을 맞힌 사실을 기록한다 — 리더보드의 "맞힘 ✓" 표시용. */
export async function markSolved(round: number, playerId: string): Promise<void> {
  if (!redis) return
  await redis.hset(solvedKey(round), { [playerId]: 1 })
}

export type RankRow = {
  rank: number
  nick: string
  rating: number
  rounds: number
  placing: boolean
  me: boolean
}
export type RankBoard = { entries: RankRow[]; me: RankRow | null }

/**
 * 랭크 모드 한 회차의 성적을 기록하고 레이팅을 다시 계산한다.
 * 회차별 성적을 덮어쓰고 전체에서 다시 계산하므로 몇 번을 불러도 결과가 같다.
 */
export async function updateRank(
  round: number,
  playerId: string,
  nick: string,
  input: { solved: boolean; best: number; attempts: number },
): Promise<{ rating: number; rounds: number } | null> {
  if (!redis) return null

  // 힌트를 연 날은 성적이 깎인다 — 열람 사실은 서버에 기록돼 있다.
  const [hintUsed, sketchUsed] = await Promise.all([
    redis.hget(rmHintKey(round), playerId),
    redis.hget(rmSketchKey(round), playerId),
  ])
  const performance = dailyPerformance({
    ...input,
    hintUsed: !!hintUsed,
    sketchUsed: !!sketchUsed,
  })
  const saved = await redis.hget(rankPerfKey(playerId), String(round))
  if (saved != null && Number(saved) === performance) return null

  await redis.hset(rankPerfKey(playerId), { [round]: performance })

  const raw = (await redis.hgetall(rankPerfKey(playerId))) as Record<string, unknown> | null
  const history = Object.entries(raw ?? {}).map(([key, value]) => ({
    round: Number(key),
    performance: Number(value) || 0,
  }))
  const rating = ratingFrom(history)
  const rounds = history.length

  await Promise.all([
    redis.hset(rankRatingKey(), { [playerId]: rating }),
    redis.hset(rankRoundsKey(), { [playerId]: rounds }),
    redis.hset(rankNickKey(), { [playerId]: nick }),
    // 배치가 끝난 사람만 랭킹 표에 올린다.
    rounds >= PLACEMENT_ROUNDS
      ? redis.zadd(rankZKey(), { score: rating, member: playerId })
      : Promise.resolve(null),
  ])

  return { rating, rounds }
}

/* 랭크 모드의 회차별 내 성적 — 일반 모드 리더보드와 완전히 다른 네임스페이스. */
const rmBestKey = (round: number) => `rm${RANK_EPOCH}:${round}:best`
const rmAttKey = (round: number) => `rm${RANK_EPOCH}:${round}:att`
const rmSolvedKey = (round: number) => `rm${RANK_EPOCH}:${round}:solved`
const rmHintKey = (round: number) => `rm${RANK_EPOCH}:${round}:hint`
const rmSketchKey = (round: number) => `rm${RANK_EPOCH}:${round}:sketch`

/** 랭크 모드 제출 1회 — 최고 점수와 시도 횟수를 기록하고 현재 최고를 돌려준다. */
export async function submitRankAttempt(
  round: number,
  playerId: string,
  score: number,
  attempt: number,
): Promise<{ best: number; attempts: number }> {
  if (!redis) return { best: score, attempts: attempt }
  const previous = await redis.hget(rmBestKey(round), playerId)
  const best = Math.max(Number(previous) || 0, score)
  await Promise.all([
    redis.hset(rmBestKey(round), { [playerId]: best }),
    redis.hset(rmAttKey(round), { [playerId]: attempt }),
  ])
  return { best, attempts: attempt }
}

/**
 * 랭크 힌트 열람 — 정해진 시도 횟수를 넘긴 뒤에만 허용하고, 열었다는 사실을
 * 기록한다(성적 벌점의 근거). 한 번 열면 되돌리지 않는다.
 */
export async function openRankHint(
  round: number,
  playerId: string,
  kind: 'letters' | 'sketch' = 'letters',
): Promise<{ ok: boolean; attempts: number }> {
  if (!redis) return { ok: true, attempts: 0 }
  const attempts = Number(await redis.hget(rmAttKey(round), playerId)) || 0
  const need = kind === 'sketch' ? RANK_SKETCH_UNLOCK : RANK_HINT_UNLOCK
  if (attempts < need) return { ok: false, attempts }
  const key = kind === 'sketch' ? rmSketchKey(round) : rmHintKey(round)
  await redis.hset(key, { [playerId]: 1 })
  return { ok: true, attempts }
}

/** 랭크 모드 정답 처리 — 맞힘을 기록하고 그 회차 성적을 돌려준다. */
export async function markRankSolved(
  round: number,
  playerId: string,
): Promise<{ best: number; attempts: number }> {
  if (!redis) return { best: 0, attempts: 0 }
  await redis.hset(rmSolvedKey(round), { [playerId]: 1 })
  const [best, attempts] = await Promise.all([
    redis.hget(rmBestKey(round), playerId),
    redis.hget(rmAttKey(round), playerId),
  ])
  return { best: Number(best) || 0, attempts: Number(attempts) || 0 }
}

/** 내 랭크 현황 (레이팅·판 수). 기록이 없으면 0. */
export async function getMyRank(playerId: string): Promise<{ rating: number; rounds: number }> {
  if (!redis) return { rating: 0, rounds: 0 }
  const [rating, rounds] = await Promise.all([
    redis.hget(rankRatingKey(), playerId),
    redis.hget(rankRoundsKey(), playerId),
  ])
  return { rating: Number(rating) || 0, rounds: Number(rounds) || 0 }
}

/** 랭킹 조회 — 레이팅 순. 배치를 끝낸 사람만 표에 들어 있다. */
export async function getRank(playerId?: string, limit = 100): Promise<RankBoard> {
  if (!redis) return { entries: [], me: null }

  const zKeyName = rankZKey()
  const roundsKeyName = rankRoundsKey()

  const raw = (await redis.zrange(zKeyName, 0, limit - 1, {
    rev: true,
    withScores: true,
  })) as (string | number)[]

  const members: string[] = []
  for (let i = 0; i + 1 < raw.length; i += 2) members.push(String(raw[i]))

  const [nickMap, roundsRaw] = await Promise.all([
    members.length
      ? (redis.hmget(rankNickKey(), ...members) as Promise<unknown>)
      : Promise.resolve(null),
    members.length
      ? (redis.hmget(roundsKeyName, ...members) as Promise<unknown>)
      : Promise.resolve(null),
  ])
  const pick = (source: unknown, index: number, field: string): unknown =>
    Array.isArray(source) ? source[index] : (source as Record<string, unknown> | null)?.[field]

  const entries: RankRow[] = members.map((member, i) => {
    const rounds = Number(pick(roundsRaw, i, member)) || 0
    return {
      rank: i + 1,
      nick: String(pick(nickMap, i, member) ?? '익명'),
      rating: Math.round(Number(raw[i * 2 + 1]) * 10) / 10,
      rounds,
      placing: rounds < PLACEMENT_ROUNDS,
      me: !!playerId && member === playerId,
    }
  })

  let me: RankRow | null = entries.find((e) => e.me) ?? null
  if (playerId && !me) {
    const [myRank, myRating, myRounds, myNick] = await Promise.all([
      redis.zrevrank(zKeyName, playerId),
      redis.zscore(zKeyName, playerId),
      redis.hget(roundsKeyName, playerId),
      redis.hget(rankNickKey(), playerId),
    ])
    if (myRank != null && myRating != null) {
      const rounds = Number(myRounds) || 0
      me = {
        rank: myRank + 1,
        nick: myNick != null ? String(myNick) : '익명',
        rating: Math.round(Number(myRating) * 10) / 10,
        rounds,
        placing: rounds < PLACEMENT_ROUNDS,
        me: true,
      }
    }
  }

  return { entries, me }
}

/**
 * 그림에 반응을 남기거나 되돌린다(토글). 대상은 공개 ID(해시)로 지목하며,
 * 한 사람이 같은 그림에 같은 반응을 여러 번 쌓을 수는 없다. 자기 그림에는 못 누른다.
 */
export async function react(
  round: number,
  voterPlayerId: string,
  targetId: string,
  type: ReactionType,
): Promise<{ ok: boolean; active: boolean; like: number; wow: number }> {
  if (!redis) return { ok: false, active: false, like: 0, wow: 0 }

  const voterPub = publicId(voterPlayerId)
  if (voterPub === targetId) return { ok: false, active: false, like: 0, wow: 0 }

  const field = `${targetId}:${type}`
  const claimed = await redis.hsetnx(reactVoterKey(round, voterPub), field, 1)

  let active: boolean
  if (claimed) {
    await redis.hincrby(reactCountKey(round), field, 1)
    active = true
  } else {
    // 이미 눌러둔 반응 — 다시 누르면 취소한다.
    await redis.hdel(reactVoterKey(round, voterPub), field)
    const left = await redis.hincrby(reactCountKey(round), field, -1)
    if (Number(left) < 0) await redis.hset(reactCountKey(round), { [field]: 0 })
    active = false
  }

  const counts = await redis.hmget(reactCountKey(round), `${targetId}:like`, `${targetId}:wow`)
  const at = (raw: unknown, index: number, key: string): number => {
    const value = Array.isArray(raw) ? raw[index] : (raw as Record<string, unknown> | null)?.[key]
    return Math.max(0, value != null ? Number(value) : 0)
  }
  return {
    ok: true,
    active,
    like: at(counts, 0, `${targetId}:like`),
    wow: at(counts, 1, `${targetId}:wow`),
  }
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
      id: publicId(member),
      nick: nickOf(member),
      score: Number(raw[i + 1]),
      me: !!playerId && member === playerId,
    })
  }

  // 표시되는 항목의 부가 정보만 골라 가져온다(전체 hgetall 대신 hmget → 가벼운 응답).
  // 시도 횟수·맞힘·반응 수는 항상, 썸네일은 정답을 맞힌 뒤에만.
  const pick = (raw: unknown, index: number, member: string): unknown =>
    Array.isArray(raw) ? raw[index] : (raw as Record<string, unknown> | null)?.[member]

  let myReactions: string[] | undefined
  if (members.length) {
    const reactFields = entries.flatMap((e) => [`${e.id}:like`, `${e.id}:wow`])
    const [rawThumbs, rawAtts, rawSolved, rawReacts, rawMine] = await Promise.all([
      opts.withThumbs ? redis.hmget(thumbKey(round), ...members) : Promise.resolve(null),
      redis.hmget(attKey(round), ...members),
      redis.hmget(solvedKey(round), ...members),
      redis.hmget(reactCountKey(round), ...reactFields),
      playerId
        ? (redis.hgetall(reactVoterKey(round, publicId(playerId))) as Promise<Record<
            string,
            unknown
          > | null>)
        : Promise.resolve(null),
    ])
    for (let i = 0; i < entries.length; i++) {
      const thumb = pick(rawThumbs, i, members[i])
      if (thumb != null) entries[i].thumb = String(thumb)
      const att = pick(rawAtts, i, members[i])
      if (att != null && Number(att) > 0) entries[i].attempt = Number(att)
      const solved = pick(rawSolved, i, members[i])
      if (solved != null) entries[i].solved = true
      const like = pick(rawReacts, i * 2, `${entries[i].id}:like`)
      const wow = pick(rawReacts, i * 2 + 1, `${entries[i].id}:wow`)
      if (like != null) entries[i].like = Number(like)
      if (wow != null) entries[i].wow = Number(wow)
    }
    if (rawMine) myReactions = Object.keys(rawMine)
  }

  let me: LbMe | null = null
  if (playerId) {
    const inTop = entries.find((e) => e.me)
    if (inTop) {
      me = {
        rank: inTop.rank,
        score: inTop.score,
        nick: inTop.nick,
        attempt: inTop.attempt,
        solved: inTop.solved,
      }
    } else {
      const [rank, score, att, solved] = await Promise.all([
        redis.zrevrank(zKey(round), playerId),
        redis.zscore(zKey(round), playerId),
        redis.hget(attKey(round), playerId),
        redis.hget(solvedKey(round), playerId),
      ])
      if (rank != null && score != null) {
        me = {
          rank: rank + 1,
          score: Number(score),
          nick: nickOf(playerId),
          attempt: att != null && Number(att) > 0 ? Number(att) : undefined,
          solved: solved != null,
        }
      }
    }
  }

  return { total: total || 0, entries, me, myReactions }
}
