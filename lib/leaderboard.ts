/**
 * 리더보드 표시용 타입과 닉네임 재료.
 * 실제 순위/참여자 데이터는 서버의 공용 저장소(lib/leaderboard-store.ts, Redis)에서
 * 오고, 결과 페이지가 그것을 Entry 로 그린다.
 */

export type Entry = {
  rank: number
  /** 반응 대상 지목용 공개 ID */
  id: string
  nick: string
  score: number
  d: string
  me: boolean
  /** 실제로 그린 그림의 dataURL(내 기록, 또는 정답 공개 후 남의 기록) */
  thumb?: string
  /** 아직 공개 전이라 그림을 가리고 placeholder("?")를 보여줄지 */
  hidden?: boolean
  /** 최고점 그림이 몇 번째 시도였는지 */
  attempt?: number
  /** 오늘의 단어를 맞힌 사람인지 */
  solved?: boolean
  like?: number
  wow?: number
  /** 내가 이미 누른 반응 */
  myLike?: boolean
  myWow?: boolean
}

export const NICK_ADJ = [
  '붓끝의', '느긋한', '심심한', '조용한', '배고픈', '멍때리는', '춤추는', '조급한',
  '낮잠 자는', '수줍은', '성난', '엉뚱한', '바쁜', '노래하는', '헤엄치는', '달리는',
  '졸린', '다정한', '까칠한', '용감한', '골똘한', '뒹구는', '기웃대는', '휘파람 부는',
]
export const NICK_ANI = [
  '현자', '여우', '고래', '두더지', '참새', '곰', '문어', '수달', '사슴', '너구리',
  '고슴도치', '펭귄', '올빼미', '도마뱀', '기린', '다람쥐', '물범', '알파카', '판다', '토끼',
  '해파리', '개미', '살쾡이', '까치',
]

export const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }
