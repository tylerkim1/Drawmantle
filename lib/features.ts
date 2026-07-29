/** 캔버스에서 뽑아 /api/score 로 보내는 그림 특징. 이미지 대신 이 요약만 전송한다. */

export type DrawFeatures = {
  /** 획 수 (지우개 제외) */
  strokes: number
  /** 점 개수 합 */
  points: number
  /** 선 길이 합 (캔버스 단위) */
  ink: number
  /** 바운딩 박스가 캔버스에서 차지하는 비율 0~1 */
  coverage: number
  /** 바운딩 박스 가로세로비 (w/h) */
  aspect: number
  /** 중심점 0~1 */
  cx: number
  cy: number
}

export type ScoreRequest = {
  round: number
  attempt: number
  features: DrawFeatures
}

export type ScoreResponse = {
  score: number
  rank: number
  total: number
}

export type GuessRequest = {
  round: number
  word: string
}

export type GuessResponse = {
  correct: boolean
  /** 정답은 아니지만 결이 비슷한 단어인지 — 정답 자체는 절대 응답에 담지 않는다. */
  near: boolean
}
