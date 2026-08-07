/**
 * 랭크 모드의 실력 지표 — 점수를 쌓는 게 아니라 0~100 사이의 "레이팅"이 실력
 * 쪽으로 이동하고, 그 구간이 티어가 된다. 매일 참여만 해서는 오르지 않고,
 * 못한 날에는 내려간다.
 */

/**
 * 랭크 규칙이 바뀌면 이 번호를 올린다. 저장 키에 들어가므로 이전 기록은 자동으로
 * 무효가 되고 모두가 새 규칙에서 다시 시작한다.
 * - 1: 최초 (힌트 전혀 없음)
 * - 2: 카테고리 공개
 * - 3: 단어 풀을 누구나 아는 단어로 교체
 */
export const RANK_EPOCH = 3

/** 하루 성적 0~100. 못 맞히면 0~40, 맞히면 60~100 구간에 놓인다. */
export function dailyPerformance(input: {
  solved: boolean
  best: number
  attempts: number
  /** 글자 수 힌트를 열었는지 — 열고 맞히면 성적이 크게 깎인다. */
  hintUsed?: boolean
  /** AI 그림 힌트를 열었는지 — 40회 뒤에 열리고, 여기서 한 번 더 깎인다. */
  sketchUsed?: boolean
}): number {
  const best = Math.max(0, Math.min(100, Math.round(input.best)))
  if (input.attempts <= 0) return 0

  // 못 맞혔어도 그림이 정답에 가까웠다면 그만큼은 인정한다.
  if (!input.solved) return Math.round(best * 0.4)

  // 맞혔다면 60점부터 시작해, 유사도와 적은 시도로 나머지를 채운다.
  const quality = best / 100
  const efficiency = Math.max(0, Math.min(1, 1 - (input.attempts - 1) / EFFICIENT_ATTEMPTS))
  const raw = 60 + 25 * quality + 15 * efficiency

  let multiplier = 1
  if (input.hintUsed) multiplier *= RANK_HINT_PENALTY
  if (input.sketchUsed) multiplier *= RANK_SKETCH_PENALTY
  if (multiplier === 1) return Math.round(raw)
  // 크게 깎되 못 맞힌 날(최대 40)보다는 항상 위에 두는 바닥값 —
  // 힌트를 열었더라도 끝까지 맞히는 쪽이 이득이어야 한다.
  return Math.round(Math.max(RANK_HINT_FLOOR, raw * multiplier))
}

/** 랭크 글자 수 힌트 — 이만큼 그려야 열 수 있다. */
export const RANK_HINT_UNLOCK = 20
/** 랭크 AI 그림 힌트 — 이만큼 그려야 열 수 있다. */
export const RANK_SKETCH_UNLOCK = 40
/** 글자 수 힌트를 열고 맞혔을 때 곱하는 배율. */
export const RANK_HINT_PENALTY = 0.6
/** AI 그림 힌트를 열고 맞혔을 때 곱하는 배율(글자 수와 곱해진다). */
export const RANK_SKETCH_PENALTY = 0.75
/** 힌트를 써도 맞히면 최소 이만큼은 준다 — 못 맞힌 날 상한(40)보다 위. */
export const RANK_HINT_FLOOR = 45

/** 이 횟수 안에 맞히면 효율 점수가 남는다. 그 이상은 효율 0. */
export const EFFICIENT_ATTEMPTS = 30

/**
 * 레이팅은 **최근 RECENT_WINDOW 판 중 잘한 COUNTED_BEST 판의 평균**이다.
 *
 * - 총합이 아니므로 매일 참여만으로는 오르지 않는다.
 * - 못한 날 몇 판은 빠지므로 하루 망쳤다고 티어가 무너지지 않는다.
 * - 최근 판만 보므로 예전에 잘했던 기록으로 계속 버틸 수 없다.
 */
export const RECENT_WINDOW = 10
export const COUNTED_BEST = 5

/** 티어가 확정되기 전 필요한 판 수 — 그 전까지는 "배치 중". */
export const PLACEMENT_ROUNDS = 3

/** 회차별 성적에서 레이팅을 계산한다. (회차 번호, 성적) 목록을 받는다. */
export function ratingFrom(history: { round: number; performance: number }[]): number {
  if (history.length === 0) return 0
  const recent = [...history].sort((a, b) => b.round - a.round).slice(0, RECENT_WINDOW)
  const counted = recent
    .map((h) => h.performance)
    .sort((a, b) => b - a)
    .slice(0, Math.min(COUNTED_BEST, recent.length))
  const sum = counted.reduce((acc, value) => acc + value, 0)
  return Math.max(0, Math.min(100, Math.round((sum / counted.length) * 10) / 10))
}

export type Tier = {
  key: string
  name: string
  min: number
  color: string
  icon: string
}

/** 낮은 구간부터. min 이상이면 그 티어다. */
export const TIERS: Tier[] = [
  { key: 'bronze', name: '브론즈', min: 0, color: 'var(--warm)', icon: '🥉' },
  { key: 'silver', name: '실버', min: 30, color: 'var(--muted)', icon: '🥈' },
  { key: 'gold', name: '골드', min: 50, color: 'var(--warm)', icon: '🥇' },
  { key: 'platinum', name: '플래티넘', min: 68, color: 'var(--cold)', icon: '💠' },
  { key: 'diamond', name: '다이아몬드', min: 82, color: 'var(--cold)', icon: '💎' },
  { key: 'master', name: '마스터', min: 92, color: 'var(--accent)', icon: '👑' },
]

export function tierOf(rating: number): Tier {
  let found = TIERS[0]
  for (const tier of TIERS) if (rating >= tier.min) found = tier
  return found
}

/** 다음 티어까지 남은 레이팅. 최고 티어면 null. */
export function nextTier(rating: number): { tier: Tier; remaining: number } | null {
  const upper = TIERS.find((t) => t.min > rating)
  if (!upper) return null
  return { tier: upper, remaining: Math.round((upper.min - rating) * 10) / 10 }
}

