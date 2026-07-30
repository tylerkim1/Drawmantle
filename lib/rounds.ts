/**
 * 회차 · 정답 단어.
 * ANCHOR.date 가 #1(첫 회차)이고, 하루 지날 때마다 회차가 +1 되면서 ANSWERS 를
 * 앞에서 뒤로 순서대로 진행한다. 목록 끝에 도달하면 다시 처음으로 순환한다.
 * ※ 정식 오픈 날짜를 #1 로 삼으려면 ANCHOR.date 만 그 날짜로 바꾸면 된다.
 */

export const ANCHOR = { date: '2026-07-30', round: 1 } as const

/**
 * 정답 목록 — index 0 이 #1(첫날), 뒤로 갈수록 다음 날 회차.
 * 즉 "오늘의 정답"을 바꾸려면 이 배열의 맨 앞 항목을 고치면 된다.
 * SketchCLIP의 open-vocabulary 텍스트 인코더에 넣을 영어 라벨도 함께 둔다.
 */
const ANSWERS = [
  { word: '수영', visionLabel: 'a person swimming' },
  { word: '변기', visionLabel: 'toilet' },
  { word: '강아지', visionLabel: 'dog' },
  { word: '집', visionLabel: 'house' },
  { word: '사과', visionLabel: 'apple' },
  { word: '자전거', visionLabel: 'bicycle' },
  { word: '우산', visionLabel: 'umbrella' },
  { word: '나무', visionLabel: 'tree' },
  { word: '기차', visionLabel: 'train' },
  { word: '물고기', visionLabel: 'fish' },
  { word: '안경', visionLabel: 'eyeglasses' },
  { word: '의자', visionLabel: 'chair' },
  { word: '달', visionLabel: 'moon' },
  { word: '주전자', visionLabel: 'kettle' },
  { word: '신발', visionLabel: 'shoe' },
  { word: '열쇠', visionLabel: 'key' },
  { word: '풍선', visionLabel: 'balloon' },
  { word: '버섯', visionLabel: 'mushroom' },
  { word: '선인장', visionLabel: 'cactus' },
  { word: '등대', visionLabel: 'lighthouse' },
  { word: '연필', visionLabel: 'pencil' },
] as const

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

/** 회차 → ANSWERS 인덱스. #1 이 index 0, 이후 날마다 앞으로 진행하며 순환. */
function answerIndex(round: number): number {
  const forward = round - ANCHOR.round // 0 = 첫날(#1), 1 = 다음 날 …
  return ((forward % ANSWERS.length) + ANSWERS.length) % ANSWERS.length
}

/** 회차 → 정답 단어. 서버/클라이언트 공통. */
export function answerForRound(round: number): string {
  return ANSWERS[answerIndex(round)].word
}

/** 서버의 zero-shot 분류에 사용하는 전체 후보군과 해당 회차의 정답 라벨. */
export function visionLabelsForRound(round: number): { candidates: string[]; target: string } {
  return {
    candidates: ANSWERS.map((answer) => answer.visionLabel),
    target: ANSWERS[answerIndex(round)].visionLabel,
  }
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
