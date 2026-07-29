/** 리더보드용 더미 낙서 — viewBox 0 0 100 100 의 path d 문자열. 시안 sketches() 그대로. */

export const SKETCHES = {
  good: 'M30 55 Q30 30 50 30 Q70 30 70 55 Q70 78 50 78 Q30 78 30 55 M32 40 L26 22 L44 36 M68 40 L74 22 L56 36 M42 52 h4 M54 52 h4 M48 60 l2 4 h-4 z M28 62 h-14 M28 66 h-14 M72 62 h14 M72 66 h14',
  ok: 'M34 58 Q32 34 50 34 Q68 34 66 58 Q64 76 50 76 Q36 76 34 58 M34 44 L28 26 M66 44 L72 26 M43 54 h3 M54 54 h3 M47 62 h6',
  rough:
    'M30 60 Q34 38 52 36 Q70 38 68 60 Q62 74 50 74 Q38 74 30 60 M36 46 L30 30 M64 46 L70 30 M44 56 c1 1 2 1 3 0 M55 56 c1 1 2 1 3 0',
  scrib:
    'M32 58 C30 40 40 34 50 34 C64 32 70 46 68 58 C66 72 54 74 50 74 C40 74 34 68 32 58 M40 48 l4 2 M58 48 l4 2 M46 62 q4 3 8 0',
  blob: 'M28 56 Q30 36 50 36 Q72 36 72 58 Q72 76 50 76 Q30 76 28 56 M38 30 l6 12 M62 30 l-6 12',
} as const

export type SketchKey = keyof typeof SKETCHES

/** 점수가 높을수록 완성도 높은 낙서를 배정한다. */
export function sketchForScore(score: number): string {
  if (score >= 90) return SKETCHES.good
  if (score >= 82) return SKETCHES.ok
  if (score >= 74) return SKETCHES.rough
  if (score >= 66) return SKETCHES.scrib
  return SKETCHES.blob
}

/** 아카이브 카드용 단순 아이콘 path */
export const ARCHIVE_GLYPHS: Record<string, string> = {
  고양이: 'M30 55 Q30 30 50 30 Q70 30 70 55 Q70 78 50 78 Q30 78 30 55 M32 40 L26 22 L44 36 M68 40 L74 22 L56 36',
  강아지: 'M30 55 Q30 30 50 30 Q70 30 70 55 Q70 78 50 78 Q30 78 30 55',
  집: 'M25 60 L50 30 L75 60 M35 60 v18 h30 v-18',
  사과: 'M30 50 h40 M35 50 c0 -14 30 -14 30 0 M40 50 v22 h20 v-22',
  자전거: 'M28 66 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M72 66 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M28 66 L46 40 L64 66 M46 40 h12',
  우산: 'M20 52 a30 30 0 0 1 60 0 z M50 52 v24 a8 8 0 0 0 14 0',
  나무: 'M50 74 v-24 M50 50 l-16 -14 M50 50 l16 -14 M50 34 a16 16 0 1 1 .1 0',
  기차: 'M28 34 h44 v30 h-44 z M34 40 h14 v12 h-14 z M56 40 h10 v12 h-10 z M36 64 v8 M64 64 v8',
  물고기: 'M28 50 q18 -16 34 0 q-16 16 -34 0 M62 50 l12 -10 v20 z M38 46 h.1',
  안경: 'M22 50 m0 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M54 50 m0 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M46 50 h8',
}

export function glyphForWord(word: string): string {
  return ARCHIVE_GLYPHS[word] ?? SKETCHES.blob
}
