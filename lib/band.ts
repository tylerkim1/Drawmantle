/** 유사도 온도 밴드 — 시안의 band() 와 동일한 임계값. 숫자는 항상 라벨과 함께 표기한다. */

export type Band = {
  key: 'cold' | 'warm' | 'hot'
  label: string
  icon: string
  color: string // CSS var
}

export function band(score: number): Band {
  if (score >= 65) return { key: 'hot', label: '뜨겁다', icon: '🔥', color: 'var(--hot)' }
  if (score >= 40) return { key: 'warm', label: '미지근하다', icon: '☁️', color: 'var(--warm)' }
  return { key: 'cold', label: '차갑다', icon: '❄️', color: 'var(--cold)' }
}

/** 게이지 바(4b)의 구역 비율 — 0·차갑다 40% / 미지근 25% / 뜨겁다 35% */
export const GAUGE_ZONES = [
  { key: 'cold', width: 40 },
  { key: 'warm', width: 25 },
  { key: 'hot', width: 35 },
] as const

/** 상위 몇 % — 반올림, 최소 1% */
export function topPercent(rank: number, total: number): number {
  if (total <= 0) return 100
  return Math.max(1, Math.round((rank / total) * 100))
}
