/**
 * 정답 풀 점검 — 두 풀(일반·랭크)의 구조와 카테고리를 검사한다.
 *
 *   node scripts/check-words.mjs
 *
 * **정답 단어는 절대 출력하지 않는다.** 실패해도 개수와 회차 번호만 알려주므로
 * 터미널을 그대로 열어 둬도 스포일러가 없다. 고칠 위치는 회차 번호로 찾는다.
 */
import { readFileSync } from 'node:fs'

const ROW = /\{\s*word:\s*'([^']+)',\s*visionLabel:\s*'([^']+)',\s*category:\s*'([^']+)'\s*\}/g

function load(path) {
  const src = readFileSync(path, 'utf8')
  return [...src.matchAll(ROW)].map(([, word, visionLabel, category]) => ({
    word,
    visionLabel,
    category,
  }))
}

/**
 * 카테고리는 **가장 구체적인 상위 개념**을 쓴다. 힌트로 쓰이기 때문에, 넓은 말은
 * 힌트 역할을 못 한다 — 어부를 '사람'이라고 하면 아무것도 좁혀 주지 않는다.
 * 아래 목록에 걸리는 영어 라벨은 반드시 '직업'이어야 한다.
 */
const OCCUPATIONS = new Set(
  `fisherman fisher farmer chef cook doctor nurse policeman police firefighter fireman teacher
   soldier pilot sailor singer dancer painter artist photographer barber hairdresser baker butcher
   carpenter blacksmith clown magician astronaut diver hunter judge lawyer waiter waitress driver
   postman mailman scientist engineer nun monk priest athlete boxer referee goalkeeper
   detective spy guard miner shepherd mechanic plumber dentist veterinarian librarian cashier clerk
   reporter journalist announcer model actor actress comedian conductor musician violinist pianist
   drummer guitarist sculptor architect tailor shoemaker potter weaver florist gardener beekeeper
   lifeguard coach cheerleader secretary banker programmer pharmacist surgeon captain janitor
   builder welder electrician locksmith barista bartender accountant translator author writer poet
   director producer designer stylist therapist midwife paramedic ranger navigator astronomer
   archaeologist biologist chemist physicist professor principal trainer jockey matador acrobat
   juggler puppeteer`
    .trim()
    .split(/\s+/),
)

/** 넓은 말이라 힌트로 쓸 수 없는 카테고리 — 더 좁은 이름으로 갈라야 한다. */
const TOO_BROAD = new Set(['것', '사물', '기타', '일반'])

/**
 * 사람이 지은 것은 집이든 울타리든 모두 '건축물' 하나로 묶는다 —
 * '건물'과 '건축물'로 쪼개면 힌트가 정답을 지나치게 좁힌다.
 */
const STRUCTURES = new Set(
  `fence bridge gate wall well tower dam tunnel pyramid fountain arch crosswalk
   drawbridge obelisk monument watchtower`
    .trim()
    .split(/\s+/),
)

/**
 * 참인 상위 개념이 있어 합쳐 버린 카테고리 → 그 상위 개념.
 * 카테고리를 잘게 쪼갤수록 힌트가 정답을 좁혀 게임이 쉬워진다. 부모로 불러도
 * 어색하지 않으면(비누→생활용품) 합치고, 어색하면(약→생활용품) 남겨 둔다.
 */
const MERGED_AWAY = new Map([
  ['주방용품', '생활용품'],
  ['위생용품', '생활용품'],
  ['청소용품', '생활용품'],
  ['건물', '건축물'],
  ['식물', '자연'],
])

const failures = []
const warnings = []
const fail = (m) => failures.push(m)
const warn = (m) => warnings.push(m)

const pools = [
  { name: '일반', path: 'lib/rounds.ts', rows: load('lib/rounds.ts') },
  { name: '랭크', path: 'lib/rank-words.ts', rows: load('lib/rank-words.ts') },
]

for (const pool of pools) {
  const { name, rows } = pool

  if (rows.length !== 365) fail(`${name}: 365개가 아니라 ${rows.length}개`)

  const seen = new Set()
  for (const r of rows) {
    if (seen.has(r.word)) fail(`${name}: 같은 단어가 두 번 들어 있다 (#${rows.indexOf(r) + 1})`)
    seen.add(r.word)
  }

  // 이웃한 회차가 같은 카테고리면 며칠 내내 같은 힌트가 나온다.
  const runs = []
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].category === rows[i - 1].category) runs.push(i + 1)
  }
  if (runs.length) warn(`${name}: 앞 회차와 카테고리가 같은 곳 ${runs.length}군데 (#${runs.join(', #')})`)

  // 카테고리 정밀도
  rows.forEach((r, i) => {
    const round = i + 1
    const tokens = r.visionLabel.toLowerCase().split(/\s+/)
    // 합성어(‘소방차’ 처럼 직업어를 품은 사물)는 제외하고, 라벨 자체가 직업일 때만 본다.
    if (OCCUPATIONS.has(r.visionLabel.toLowerCase()) && r.category !== '직업') {
      fail(`${name} #${round}: 직업인데 카테고리가 '${r.category}'`)
    }
    if (STRUCTURES.has(r.visionLabel.toLowerCase()) && r.category !== '건축물') {
      fail(`${name} #${round}: 건축물인데 카테고리가 '${r.category}'`)
    }
    // 되살아나면 안 되는 세부 카테고리 — 참인 상위 개념이 있으므로 합쳐 두었다.
    if (MERGED_AWAY.has(r.category)) {
      fail(`${name} #${round}: '${r.category}' 는 '${MERGED_AWAY.get(r.category)}' 로 합쳤다`)
    }
    if (TOO_BROAD.has(r.category)) fail(`${name} #${round}: 카테고리 '${r.category}' 는 너무 넓다`)
    if (tokens.some((t) => !/^[a-z-]+$/.test(t))) {
      fail(`${name} #${round}: visionLabel 에 영문 아닌 문자가 있다`)
    }
  })

  // 한 카테고리가 풀의 4분의 1을 넘으면 사실상 '기타' 통이다.
  const counts = new Map()
  for (const r of rows) counts.set(r.category, (counts.get(r.category) ?? 0) + 1)
  for (const [category, n] of counts) {
    if (n > rows.length / 4) warn(`${name}: '${category}' 가 ${n}개 — 잡동사니 통이 되어 간다`)
  }

  pool.counts = counts
}

// 두 풀은 한 단어도 겹치면 안 된다 — 일반 모드 힌트로 랭크 정답을 알아낼 수 있다.
const normal = new Set(pools[0].rows.map((r) => r.word))
const overlap = pools[1].rows.filter((r) => normal.has(r.word)).length
if (overlap) fail(`두 풀이 ${overlap}개 겹친다`)

for (const pool of pools) {
  const sorted = [...pool.counts].sort((a, b) => b[1] - a[1])
  console.log(`\n${pool.name} 풀 (${pool.rows.length}개) — 카테고리 ${sorted.length}종`)
  for (const [category, n] of sorted) console.log(`   ${category.padEnd(8)} ${n}`)
}

console.log('')
for (const w of warnings) console.log(`⚠  ${w}`)
for (const f of failures) console.log(`✖  ${f}`)

if (failures.length) {
  console.log(`\n실패 ${failures.length}건`)
  process.exit(1)
}
console.log(`통과 · 경고 ${warnings.length}건`)
