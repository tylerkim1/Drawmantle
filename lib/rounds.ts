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
  { word: '로켓', visionLabel: 'rocket', category: '탈것' },
  { word: '상어', visionLabel: 'shark', category: '동물' },
  { word: '케이크', visionLabel: 'cake', category: '음식' },
  { word: '가위', visionLabel: 'scissors', category: '도구' },
  { word: '문어', visionLabel: 'octopus', category: '동물' },
  { word: '헬리콥터', visionLabel: 'helicopter', category: '탈것' },
  { word: '촛불', visionLabel: 'candle', category: '물건' },
  { word: '낙타', visionLabel: 'camel', category: '동물' },
  { word: '성', visionLabel: 'castle', category: '건물' },
  { word: '도끼', visionLabel: 'axe', category: '도구' },
  { word: '하트', visionLabel: 'heart', category: '모양·기호' },
  { word: '별', visionLabel: 'star', category: '자연' },
  { word: '종', visionLabel: 'bell', category: '물건' },
  { word: '왕관', visionLabel: 'crown', category: '물건' },
  { word: '텐트', visionLabel: 'tent', category: '물건' },
  { word: '달팽이', visionLabel: 'snail', category: '동물' },
  { word: '해바라기', visionLabel: 'sunflower', category: '식물' },
  { word: '눈사람', visionLabel: 'snowman', category: '캐릭터' },
  { word: '바나나', visionLabel: 'banana', category: '음식' },
  { word: '도넛', visionLabel: 'donut', category: '음식' },
  { word: '머그컵', visionLabel: 'mug', category: '물건' },
  { word: '비행기', visionLabel: 'airplane', category: '탈것' },
  { word: '거북이', visionLabel: 'turtle', category: '동물' },
  { word: '유령', visionLabel: 'ghost', category: '캐릭터' },
  { word: '로봇', visionLabel: 'robot', category: '캐릭터' },
  { word: '피라미드', visionLabel: 'pyramid', category: '건물' },
  { word: '풍차', visionLabel: 'windmill', category: '건물' },
  { word: '사다리', visionLabel: 'ladder', category: '도구' },
  { word: '망치', visionLabel: 'hammer', category: '도구' },
  { word: '나비', visionLabel: 'butterfly', category: '동물' },
] as const

/** 오답이지만 "결이 비슷한" 단어 — 오답 화면 문구 분기에만 쓰인다. */
const NEAR: Record<string, string[]> = {
  로켓: ['우주선', '미사일', '비행기'],
  상어: ['고래', '돌고래', '물고기'],
  케이크: ['빵', '도넛', '파이'],
  문어: ['오징어', '해파리', '낙지'],
  헬리콥터: ['비행기', '드론', '잠자리'],
  별: ['달', '해', '불가사리'],
  하트: ['사랑', '풍선'],
  왕관: ['모자', '티아라'],
  거북이: ['달팽이', '개구리'],
  비행기: ['헬리콥터', '새', '로켓'],
  나비: ['나방', '잠자리', '벌'],
  눈사람: ['사람', '유령'],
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

/* ── 단어 힌트 ─────────────────────────────────────────────────
   카테고리는 처음부터 공개(탐색 범위를 잡아주는 기본 정보).
   글자 수·초성은 처음부터 열 수 있지만 전적으로 본인 선택 — 열기 전엔 안 보인다.
   ──────────────────────────────────────────────────────────── */

/** 하루(회차당) 단어 맞히기 제한 — 그림이 메인이 되도록 브루트포스를 막는다. */
export const GUESS_LIMIT = 10

const CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

function chosungOf(word: string): string {
  return [...word]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00
      if (code < 0 || code > 11171) return ch
      return CHOSUNG[Math.floor(code / 588)]
    })
    .join('')
}

export function hintsForRound(round: number): {
  category: string
  length: number
  chosung: string
} {
  const answer = ANSWERS[answerIndex(round)]
  return {
    category: answer.category,
    length: [...answer.word].length,
    chosung: chosungOf(answer.word),
  }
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
