/**
 * 회차 · 정답 단어.
 * 시안 보드 기준: 2026-07-29 = #142(고양이), #141 강아지, #140 집, #139 사과.
 */

export const ANCHOR = { date: '2026-07-29', round: 142 } as const

/** 정답 목록 — index 0 이 앵커 회차(#142), 뒤로 갈수록 과거 회차. */
const WORDS = [
  '고양이',
  '강아지',
  '집',
  '사과',
  '자전거',
  '우산',
  '나무',
  '기차',
  '물고기',
  '안경',
  '의자',
  '달',
  '주전자',
  '신발',
  '열쇠',
  '풍선',
  '버섯',
  '선인장',
  '등대',
  '연필',
]

/** 오답이지만 "결이 비슷한" 단어 — 오답 화면 문구 분기에만 쓰인다. */
const NEAR: Record<string, string[]> = {
  고양이: ['호랑이', '사자', '여우', '토끼', '강아지', '표범', '삵'],
  강아지: ['늑대', '여우', '고양이', '곰'],
  집: ['건물', '아파트', '오두막', '학교', '교회'],
  사과: ['배', '복숭아', '토마토', '체리', '자두'],
  자전거: ['오토바이', '세발자전거', '스쿠터'],
  우산: ['양산', '파라솔', '버섯'],
  나무: ['숲', '덤불', '브로콜리'],
  기차: ['지하철', '버스', '트램'],
  물고기: ['상어', '고래', '돌고래'],
  안경: ['선글라스', '돋보기'],
}

function dayIndex(d: Date) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

const ANCHOR_INDEX = dayIndex(new Date(`${ANCHOR.date}T00:00:00`))

export function roundForDate(d: Date): number {
  return ANCHOR.round + (dayIndex(d) - ANCHOR_INDEX)
}

export function todayRound(): number {
  return roundForDate(new Date())
}

export function dateForRound(round: number): Date {
  const d = new Date(`${ANCHOR.date}T00:00:00`)
  d.setDate(d.getDate() + (round - ANCHOR.round))
  return d
}

/** 회차 → 정답 단어. 서버/클라이언트 공통. */
export function answerForRound(round: number): string {
  const back = ANCHOR.round - round // 0 = 오늘, 1 = 어제 …
  const i = ((back % WORDS.length) + WORDS.length) % WORDS.length
  return WORDS[i]
}

export function nearWordsForRound(round: number): string[] {
  return NEAR[answerForRound(round)] ?? []
}

/** "7 · 29 (화)" */
export function formatHeaderDate(d: Date): string {
  const days = ['일', '월', '화', '수', '목', '금', '토']
  return `${d.getMonth() + 1} · ${d.getDate()} (${days[d.getDay()]})`
}

/** "7/28" */
export function formatShortDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 다음 회차까지 남은 시간 (ms) */
export function msUntilNextRound(now = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return next.getTime() - now.getTime()
}

export function formatCountdown(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000))
  const h = String(Math.floor(t / 3600)).padStart(2, '0')
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, '0')
  const s = String(t % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}
