/**
 * 랭크 점수 — 하루치 성적을 하나의 숫자로 묶고, 그 평균으로 순위를 낸다.
 * 서버/클라이언트 공통이라 계산 규칙이 한 곳에만 있다.
 */

/** 정답을 맞혔을 때의 기본 점수 — 그림으로 뜻이 통했다는 게 가장 큰 축. */
export const SOLVE_POINTS = 100

/** 효율 보너스 상한. 이 횟수까지 그리면 보너스가 남고, 넘기면 감점으로 넘어간다. */
export const EFFICIENCY_FREE_ATTEMPTS = 50

/** 효율 감점 하한 — 아무리 많이 그려도 이보다 더 깎이지는 않는다. */
export const EFFICIENCY_FLOOR = -25

/** 하루 최고 점수(맞힘 100 + 유사도 100 + 효율 49). */
export const MAX_DAILY = SOLVE_POINTS + 100 + (EFFICIENCY_FREE_ATTEMPTS - 1)

/**
 * 평균에 섞을 가상의 기본 회차 수와 그 점수.
 * 1~2회만 하고 높은 점수를 낸 사람이 곧장 1위가 되는 걸 막고, 회차가 쌓일수록
 * 자기 실력 쪽으로 수렴하게 한다(IMDb 가중평균과 같은 방식).
 */
export const PRIOR_ROUNDS = 3
export const PRIOR_SCORE = 90

export type DailyBreakdown = {
  solved: number
  similarity: number
  efficiency: number
  total: number
}

/**
 * 하루 점수 = 맞힘 + 최고 유사도 + 효율.
 * 효율은 맞힌 사람에게만 준다 — 안 그리고 안 맞힌 쪽이 이득이 되면 안 되니까.
 */
export function dailyScore(input: {
  solved: boolean
  best: number
  attempts: number
}): DailyBreakdown {
  const { solved, attempts } = input
  const best = Math.max(0, Math.min(100, Math.round(input.best)))

  if (attempts <= 0) return { solved: 0, similarity: 0, efficiency: 0, total: 0 }

  const solvedPoints = solved ? SOLVE_POINTS : 0
  const efficiency = solved
    ? Math.max(EFFICIENCY_FLOOR, EFFICIENCY_FREE_ATTEMPTS - attempts)
    : 0

  return {
    solved: solvedPoints,
    similarity: best,
    efficiency,
    total: Math.max(0, solvedPoints + best + efficiency),
  }
}

/**
 * 랭킹에 쓰는 값 — 하루 점수의 가중평균.
 * 매일 참여만 해서 총합을 불리는 것으로는 위로 못 가고, 하루하루의 성적이 좋아야 오른다.
 */
export function rating(sum: number, rounds: number): number {
  return (sum + PRIOR_ROUNDS * PRIOR_SCORE) / (rounds + PRIOR_ROUNDS)
}

/** 주차 — #1~#7 이 0주차. 주간 랭킹 리셋 기준. */
export function weekOf(round: number): number {
  return Math.floor((round - 1) / 7)
}

/** 주차 → 그 주의 회차 범위 */
export function weekRange(week: number): { first: number; last: number } {
  return { first: week * 7 + 1, last: week * 7 + 7 }
}
