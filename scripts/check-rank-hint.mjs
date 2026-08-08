// 랭크 AI 그림 힌트의 두 갈래를 확인한다.
//   · 힌트가 있는 회차 → "AI 그림 40회" 문구 + 🔓 열기 버튼 + 실제 그림
//   · 힌트가 없는 회차 → "오늘은 AI 그림 힌트가 없어요"
// ANCHOR(lib/rounds.ts) = 2026-07-30 이 #1 이므로 날짜로 회차를 고른다.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://localhost:3941'
const EPOCH = Number(process.env.EPOCH ?? 3)

// 매니페스트에서 커버/미커버 회차를 실제로 읽어 테스트 대상을 고른다.
const manifest = readFileSync('lib/hint-sketches.ts', 'utf8')
const body = manifest.match(/RANK_SKETCH_HINTS[^=]*=\s*\{([^}]*)\}/)[1]
const covered = new Set(
  body.split(',').filter(Boolean).map((e) => Number(e.split(':')[0].trim())),
)
const dateFor = (round) => {
  const d = new Date('2026-07-30T12:00:00')
  d.setDate(d.getDate() + (round - 1))
  return d
}
const pick = (want) => {
  for (let r = 1; r <= 365; r++) if (covered.has(r) === want) return r
  return null
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })

async function check({ label, round, expectHint }) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' })
  const page = await ctx.newPage()
  const errors = []
  // 힌트를 열면 성적이 깎이므로 앱이 confirm 으로 확인을 받는다 — 테스트는 수락한다.
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => {
    const msg = String(e)
    // 브라우저 시계만 옮겨 서버/클라이언트 회차가 어긋나 생기는 경고 —
    // 테스트가 만든 상황이라 앱 결함이 아니다.
    if (!msg.includes('Hydration failed')) errors.push(msg)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })
  await page.clock.setFixedTime(dateFor(round))

  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ([r, epoch]) => {
      localStorage.setItem('drawmantle:v1:nick', '테스트화가')
      localStorage.setItem(
        `drawmantle:v1:rank${epoch}:${r}`,
        JSON.stringify({
          round: r, attempts: 42, best: 61, bestRank: 0, total: 0, solved: false,
          history: [{ score: 61, rank: 0, total: 0, at: 1 }],
        }),
      )
    },
    [round, EPOCH],
  )

  await page.goto(`${BASE}/rank/play`, { waitUntil: 'networkidle' })
  await page.locator('button:visible', { hasText: '단어 맞히기' }).first().click()
  await page.waitForTimeout(700)

  const text = await page.locator('body').innerText()
  const header = text.split('\n').find((l) => l.startsWith('힌트 —')) ?? '(못 찾음)'
  const noHintCopy = text.includes('오늘은 AI 그림 힌트가 없어요')
  const unlockBtn = text.includes('🔓 AI 그림')

  // 힌트가 있으면 열어서 그림이 실제로 로드되는지까지 본다.
  let imgOk = null
  if (expectHint && unlockBtn) {
    await page.locator('button:visible', { hasText: 'AI 그림' }).first().click()
    await page.waitForTimeout(1200)
    imgOk = await page
      .locator('img[alt="AI가 그린 그림"]')
      .first()
      .evaluate((el) => el.complete && el.naturalWidth > 0)
      .catch(() => false)
  }

  console.log(`\n[${label}] 랭크 #${round}`)
  console.log('  헤더 :', JSON.stringify(header))
  console.log(`  "없어요": ${noHintCopy}   🔓 열기: ${unlockBtn}   그림 로드: ${imgOk}`)

  const ok = expectHint ? !noHintCopy && unlockBtn && imgOk === true : noHintCopy && !unlockBtn
  console.log(`  → ${ok ? 'OK' : 'FAIL'}`)
  if (errors.length) console.log('  에러:', errors.slice(0, 2))

  await page.screenshot({ path: `.verify/rank-${label}.png` })
  await ctx.close()
  return ok && errors.length === 0
}

const results = []
results.push(await check({ label: 'has-hint', round: 10, expectHint: true }))
const none = pick(false)
if (none) results.push(await check({ label: 'no-hint', round: none, expectHint: false }))
else console.log('\n미커버 회차가 없어 "없음" 갈래는 건너뜀')

await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`)
process.exit(results.every(Boolean) ? 0 : 1)
