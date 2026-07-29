// 목업 API 스모크 테스트 — 한글 페이로드를 UTF-8 로 확실히 보낸다.
const BASE = process.env.BASE ?? 'http://localhost:3737'

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = text
  }
  return { status: res.status, json }
}

const cases = [
  ['정답 (#142 고양이)', { round: 142, word: '고양이' }],
  ['정답 + 공백', { round: 142, word: ' 고 양 이 ' }],
  ['결이 비슷한 오답', { round: 142, word: '호랑이' }],
  ['완전 오답', { round: 142, word: '냉장고' }],
  ['과거 회차 #141 강아지', { round: 141, word: '강아지' }],
  ['과거 회차 #141 에 고양이', { round: 141, word: '고양이' }],
  ['#140 집', { round: 140, word: '집' }],
  ['#139 사과', { round: 139, word: '사과' }],
]

for (const [label, body] of cases) {
  const { status, json } = await post('/api/guess', body)
  console.log(`${label.padEnd(24)} ${status} ${JSON.stringify(json)}`)
}
