/**
 * AI 그림 힌트 매니페스트 — scripts/make_hint_sketches.py 가 생성한다.
 * 회차 → SketchCLIP 이 그 그림에 준 유사도 점수. 그림 파일은
 * public/hints/n{round}.png 에 있다. 항목이 없는 회차는 힌트가 없는 것.
 *
 * 직접 편집하지 말 것 — 스크립트를 다시 돌리면 덮어써진다.
 */
export const SKETCH_HINTS: Record<number, number> = { 2: 74, 3: 70, 4: 90, 5: 79, 6: 80, 8: 77, 9: 72, 10: 85, 11: 99, 12: 95, 13: 78, 16: 92, 17: 94, 18: 89, 19: 99, 22: 77, 23: 53, 25: 99, 26: 99, 29: 85, 30: 65, 33: 84, 34: 99, 35: 57, 36: 70, 37: 86, 39: 99, 41: 79, 42: 99, 43: 83, 46: 80, 51: 85, 53: 81, 55: 78, 58: 81, 59: 95, 61: 86, 62: 76, 64: 99, 66: 99, 68: 88, 70: 90, 71: 99, 72: 99, 75: 78, 76: 99, 205: 96, 230: 87 }

export function sketchHintForRound(round: number): { src: string; score: number } | null {
  const score = SKETCH_HINTS[round]
  return score ? { src: `/hints/n${round}.png`, score } : null
}

/** 랭크 모드용 — 파일은 public/hints/r{round}.png */
export const RANK_SKETCH_HINTS: Record<number, number> = {  }

export function rankSketchHintForRound(round: number): { src: string; score: number } | null {
  const score = RANK_SKETCH_HINTS[round]
  return score ? { src: `/hints/r${round}.png`, score } : null
}
