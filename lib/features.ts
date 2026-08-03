/** 캔버스에서 뽑는 그림 특징. 빈 캔버스 검증과 UI 상태에 사용한다. */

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
  /** SketchCLIP 입력용, 흰 배경/검은 선으로 정규화한 PNG data URL. */
  image: string
  /** 공용 리더보드용 — 브라우저별 고정 ID와 표시 닉네임. */
  playerId?: string
  nick?: string
  /** 리더보드에 저장할 작은 썸네일 dataURL(정답 공개 후에만 남에게 보임). */
  thumb?: string
}

export type ScoreResponse = {
  /** 후보 개수에 영향받지 않도록 평균 오답 대비 evidence를 보정한 1~99 점수. */
  score: number
  /** 현재 후보군 안에서 정답에 부여한 SketchCLIP softmax 확률(0~1). */
  confidence?: number
  /** 정규화된 이미지/정답 텍스트 임베딩의 코사인 유사도. */
  similarity?: number
  /** 정답 logit과 평균 오답 logit의 차이. 후보가 늘어도 비교 가능한 원본 evidence. */
  relativeLogit?: number
  /** 모델 후보군 안에서 정답의 순위. */
  modelRank?: number
  candidateCount?: number
  /** edge-map · 일반 스케치 · doodle 순의 추상도 확률. */
  abstraction?: number[]
  rank: number
  total: number
}

export type GuessRequest = {
  round: number
  word: string
  /** 맞힌 사실을 리더보드에 기록하기 위한 브라우저별 ID */
  playerId?: string
}

export type GuessResponse = {
  correct: boolean
  /** 정답은 아니지만 결이 비슷한 단어인지 — 정답 자체는 절대 응답에 담지 않는다. */
  near: boolean
}
