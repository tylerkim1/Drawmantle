// 랭크 AI 그림 힌트의 두 갈래를 모두 확인한다.
//   · 힌트가 없는 회차 → "오늘은 AI 그림 힌트가 없어요"
//   · 힌트가 있는 회차 → 원래 "AI 그림 40회" 문구 + 실제 그림
// ANCHOR(lib/rounds.ts) = 2026-07-30 이 #1 이므로 날짜로 회차를 고른다.
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://localhost:3941'
const EPOCH = Number(process.env.EPOCH ?? 3)
const browser = await chromium.launch({ channel: 'chrome', headless: true })

async function check({ label, date, round, expectHint }) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.clock.setFixedTime(new Date(date))

  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ([r, epoch]) => {
      localStorage.setItem('drawmantle:v1:nick', '테스트화가')
      localStorage.setItem(
        `drawmantle:v1:rank${epoch}:${r}`,
        JSON.stringify({
          round: r,
          attempts: 42,
          best: 61,
          bestRank: 0,
          total: 0,
          solved: false,
          history: [{ score: 61, rank: 0, total: 0, at: 1 }],
        }),
      )
    },
    [round, EPOCH],
  )

  await page.goto(`${BASE}/rank/play`, { waitUntil: 'networkidle' })
  const shown = await page.locator('h1, .font-exp').first().innerText().catch(() => '')
  const rail = (await page.locator('body').innerText()).split('\n').find((l) => l.includes('힌트'))

  await page.locator('button:visible', { hasText: '단어 맞히기' }).first().click()
  await page.waitForTimeout(700)

  const text = await page.locator('body').innerText()
  const header = text.split('\n').find((l) => l.startsWith('힌트 —')) ?? '(못 찾음)'
  const hasNoHintCopy = text.includes('오늘은 AI 그림 힌트가 없어요')
  // 42회를 심었으므로 40회 잠금은 이미 풀려 🔓 열기 버튼이 나와야 한다.
  const hasUnlockBtn = text.includes('🔓 AI 그림')
  const hasLockedRow = text.includes('🔒 AI 그림')

  console.log(`\n[${label}]  (화면 표기: ${shown.trim()})`)
  console.log('  레일  :', JSON.stringify(rail ?? '(없음)'))
  console.log('  헤더  :', JSON.stringify(header))
  console.log(`  "없어요": ${hasNoHintCopy}   🔓 열기: ${hasUnlockBtn}   🔒 잠김: ${hasLockedRow}`)

  const ok = expectHint
    ? !hasNoHintCopy && hasUnlockBtn
    : hasNoHintCopy && !hasUnlockBtn && !hasLockedRow
  console.log(`  → ${ok ? 'OK' : 'FAIL'} (기대: 힌트 ${expectHint ? '있음' : '없음'})`)
  if (errors.length) console.log('  콘솔 에러:', errors.slice(0, 2))

  await page.screenshot({ path: `.verify/rank-${label}.png` })
  await ctx.close()
  return ok
}

const results = []
// #10 = 2026-08-08 (힌트 없음) / #11 = 2026-08-09 (힌트 있음, 점수 80)
results.push(await check({ label: 'round10-no-hint', date: '2026-08-08T12:00:00', round: 10, expectHint: false }))
results.push(await check({ label: 'round11-has-hint', date: '2026-08-09T12:00:00', round: 11, expectHint: true }))

await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} 통과`)
process.exit(results.every(Boolean) ? 0 : 1)
