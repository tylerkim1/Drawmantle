/**
 * 실제 Chrome 으로 전체 플레이 흐름을 태워보는 검증 스크립트.
 * 브라우저를 따로 내려받지 않고 설치된 Chrome 을 사용한다.
 *
 *   node scripts/verify.mjs            # 검증만
 *   SHOTS=1 node scripts/verify.mjs    # 스크린샷도 저장 (.verify/)
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE ?? 'http://localhost:3737'
const SHOTS = process.env.SHOTS === '1'
const OUT = '.verify'
if (SHOTS) mkdirSync(OUT, { recursive: true })
const ANCHOR_ROUND = 142
const ANSWERS = [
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

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${detail ? ` — ${detail}` : ''}`)
}

const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
// 셀렉터가 안 잡히면 60초씩 재시도하지 않고 바로 실패시킨다.
const T = 8000

try {
  /* ── 모바일 390 · 전체 플레이 흐름 ─────────────────────── */
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: 'ko-KR',
  })
  const page = await ctx.newPage()
  // 매 실행이 같은 조건에서 시작하도록 이전 기록을 한 번만 비운다.
  // (addInitScript 는 페이지 이동마다 실행돼 진행 상황까지 지워버린다.)
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => localStorage.clear())
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('requestfailed', (r) => errors.push(`requestfailed ${r.url()}`))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })

  // 1) 랜딩
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  const round = (await page.locator('text=/^#\\d+$/').first().innerText()).trim()
  const roundNumber = Number(round.slice(1))
  const answerIndex =
    (((ANCHOR_ROUND - roundNumber) % ANSWERS.length) + ANSWERS.length) % ANSWERS.length
  const currentAnswer = ANSWERS[answerIndex]
  check('랜딩 · 오늘 회차 표시', /^#\d+$/.test(round), round)
  check(
    '랜딩 · 디자인 토큰 적용',
    (await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    )) === '#ec3013',
  )
  await shot(page, '01-landing-mobile')

  // 2) 테마 토글
  const themeBefore = await page.getAttribute('html', 'data-theme')
  await page.locator('button[aria-label*="전환"]').first().click()
  const themeAfter = await page.getAttribute('html', 'data-theme')
  check('라이트/다크 토글', themeBefore !== themeAfter, `${themeBefore} → ${themeAfter}`)
  await shot(page, '02-landing-dark')
  await page.locator('button[aria-label*="전환"]').first().click()

  // 3) 드로잉 화면
  await page.goto(`${BASE}/play`, { waitUntil: 'networkidle' })
  const canvas = page.locator('canvas')
  await canvas.waitFor()
  const box = await canvas.boundingBox()
  check('드로잉 · 캔버스 렌더', !!box && box.width > 100, box ? `${Math.round(box.width)}px` : 'none')

  // 4) 빈 캔버스 제출 → 8c 모달
  await page.getByRole('button', { name: '제출하기' }).click()
  await page.waitForSelector('text=빈 캔버스는 못 내요', { timeout: 3000 })
  check('빈 캔버스 제출 차단 (8c)', true)
  await shot(page, '03-empty-canvas')
  await page.getByRole('button', { name: '그리러 가기' }).click()

  // 5) 실제로 그리기 — 포인터 드래그
  const drawStroke = async (pts) => {
    await page.mouse.move(box.x + pts[0][0], box.y + pts[0][1])
    await page.mouse.down()
    for (const [x, y] of pts.slice(1)) await page.mouse.move(box.x + x, box.y + y, { steps: 6 })
    await page.mouse.up()
  }
  const w = box.width
  await drawStroke([
    [w * 0.3, w * 0.55], [w * 0.3, w * 0.32], [w * 0.5, w * 0.28],
    [w * 0.7, w * 0.32], [w * 0.7, w * 0.55], [w * 0.5, w * 0.75], [w * 0.3, w * 0.55],
  ])
  await drawStroke([[w * 0.32, w * 0.35], [w * 0.26, w * 0.18], [w * 0.44, w * 0.3]])
  await drawStroke([[w * 0.68, w * 0.35], [w * 0.74, w * 0.18], [w * 0.56, w * 0.3]])

  const inked = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    const ctx = c.getContext('2d')
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let n = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++
    return n
  })
  check('펜으로 실제 픽셀이 그려짐', inked > 2000, `${inked}px`)
  await shot(page, '04-drawing')

  // 6) 되돌리기 — 도구는 모바일 줄/데스크톱 레일 두 벌이라 보이는 쪽만 고른다
  await page.locator('button[aria-label="되돌리기"]:visible').click()
  const afterUndo = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
    let n = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++
    return n
  })
  check('되돌리기로 획 제거', afterUndo < inked && afterUndo > 0, `${inked} → ${afterUndo}px`)

  // 7) 지우개 — 먹이 있는 선 위를 덧그어야 의미가 있다
  const inkCount = () =>
    page.evaluate(() => {
      const c = document.querySelector('canvas')
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height)
      let n = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++
      return n
    })
  await drawStroke([[w * 0.2, w * 0.9], [w * 0.8, w * 0.9]]) // 지울 대상 선
  const beforeErase = await inkCount()
  await page.locator('button[aria-label="지우개"]:visible').click()
  await drawStroke([[w * 0.25, w * 0.9], [w * 0.75, w * 0.9]]) // 같은 자리를 덧긋는다
  const afterErase = await inkCount()
  check('지우개가 픽셀을 지움', afterErase < beforeErase, `${beforeErase} → ${afterErase}px`)
  await page.locator('button[aria-label="보통 펜"]:visible').click()

  // 8) 제출 → 로딩 → 4b 피드백
  await page.getByRole('button', { name: '제출하기' }).click()
  await page.waitForSelector('text=유사도 계산 중', { timeout: 3000 })
  check('제출 중 로딩 화면 (03)', true)
  await shot(page, '05-loading')

  await page.waitForSelector('text=전체 순위', { timeout: 10000 })
  const score = Number((await page.locator('.font-exp.text-\\[60px\\]').first().innerText()).trim())
  const bandLabel = await page.locator('text=/뜨겁다|미지근하다|차갑다/').first().innerText()
  check(
    '4b 피드백 · 숫자 + 온도 라벨 동시 표기',
    Number.isFinite(score) && score > 0 && score <= 100 && !!bandLabel,
    `${score} ${bandLabel}`,
  )
  const gaugeMarkers = await page.locator('div.absolute.w-\\[4px\\]').count()
  check('4b 게이지 바 마커', gaugeMarkers >= 1)
  await shot(page, '06-feedback-4b')

  // 9) 두 번째 제출 → 직전 점수 대비 델타
  await page.getByRole('button', { name: '다시 그리기' }).click()
  await drawStroke([[w * 0.2, w * 0.85], [w * 0.8, w * 0.85]])
  await page.getByRole('button', { name: '제출하기' }).click()
  await page.waitForSelector('text=전체 순위', { timeout: 10000 })
  const hasPrev = await page.locator('text=/직전/').count()
  check('2회차 제출 · 직전 점수 비교 표시', hasPrev > 0)
  await shot(page, '07-feedback-second')

  // 10) 오답
  await page.getByRole('button', { name: '단어 맞히기', exact: true }).click()
  await page.getByLabel('정답 단어 입력').fill('냉장고')
  await page.getByRole('button', { name: '맞히기', exact: true }).click()
  await page.waitForSelector('text=아쉬워요!', { timeout: 5000 })
  check(
    '오답 상태 · 정답 미노출',
    !(await page.content()).includes(`오늘의 정답은 ${currentAnswer}`),
  )
  await shot(page, '08-wrong')

  // 11) 정답 → /result
  await page.getByLabel('정답 단어 입력').fill(currentAnswer)
  await page.getByRole('button', { name: '다시 맞히기' }).click()
  await page.waitForURL('**/result', { timeout: 8000 })
  await page.waitForSelector('text=정답 공개', { timeout: 8000 })
  check('정답 → /result 이동 & 정답 공개', true)

  const podium = await page.locator('text=오늘의 TOP 3').count()
  const myTag = await page.locator('span:text-is("나")').count()
  check('6a 시상대 + 내 순위 강조', podium > 0 && myTag > 0, `내 행 ${myTag}개`)
  await shot(page, '09-result-6a')

  await page.locator('text=/내 그림\\(\\d+등\\)으로 이동/').click()
  check('내 그림으로 이동 버튼 동작', true)

  // 11-b) 공유 카드 (07) — 정답 단어가 카드에 새어나가지 않아야 한다
  const shareCard = page.locator('text=DRAWMANTLE.GAME')
  await shareCard.scrollIntoViewIfNeeded()
  check('공유 카드 렌더', (await shareCard.count()) > 0)
  const cardText = await page.locator('text=DRAWMANTLE.GAME').locator('xpath=ancestor::div[1]').innerText()
  check('공유 카드 · 정답 단어 미포함', !cardText.includes(currentAnswer))
  await shot(page, '12-share-card')

  // 12) 아카이브
  await page.goto(`${BASE}/archive`, { waitUntil: 'networkidle' })
  await page.waitForSelector('text=지난 회차')
  const solvedMark = await page.locator('text=맞힘 ✓').count()
  check('아카이브 · 오늘 기록 반영', solvedMark > 0, `맞힘 ${solvedMark}건`)
  await shot(page, '10-archive')

  // 13) 이미 플레이함 (8b)
  await page.goto(`${BASE}/play`, { waitUntil: 'networkidle' })
  await page.waitForSelector('text=오늘은 이미', { timeout: 5000 })
  check('오늘 이미 완성 화면 (8b)', true)
  await shot(page, '11-already-played')

  // 빈 캔버스 제출 차단은 422 를 의도적으로 쓰므로 제외한다.
  const realErrors = errors.filter((e) => !e.startsWith('422 '))
  if (realErrors.length) console.log('  [errors]', JSON.stringify(realErrors, null, 2))
  check('모바일 흐름 · 콘솔/네트워크 에러 없음', realErrors.length === 0, `${realErrors.length}건`)

  // 14) 가로 스크롤 없는지 (390px)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('390px 가로 오버플로 없음', overflow <= 0, `${overflow}px`)

  // 데스크톱 검증도 같은 플레이 기록 위에서 돌린다.
  const stored = await ctx.storageState()
  await ctx.close()

  /* ── 데스크톱 ────────────────────────────────────────────── */
  const dctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ko-KR',
    storageState: stored,
  })
  const dpage = await dctx.newPage()
  const derrors = []
  dpage.on('pageerror', (e) => derrors.push(String(e)))

  await dpage.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  check('데스크톱 랜딩 · 2단 분할', (await dpage.locator('text=오늘의 정답은 비밀 🤫').count()) > 0)
  await shot(dpage, '20-landing-desktop')

  // 드로잉 화면은 아직 안 푼 상태여야 보이므로 빈 컨텍스트로 따로 확인한다.
  const freshCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ko-KR' })
  const fpage = await freshCtx.newPage()
  await fpage.goto(`${BASE}/play`, { waitUntil: 'networkidle' })
  await fpage.waitForSelector('canvas', { timeout: 8000 })
  check('데스크톱 드로잉 · 좌측 도구 레일', (await fpage.locator('button[aria-label="굵은 펜"]').count()) >= 1)
  await shot(fpage, '21-play-desktop')
  await freshCtx.close()

  await dpage.goto(`${BASE}/result`, { waitUntil: 'networkidle' })
  await dpage.waitForSelector('text=정답 공개', { timeout: 8000 })
  const tiles = await dpage.locator('.grid-cols-5 > div').count()
  check('데스크톱 결과 · 5열 갤러리 (D·4)', tiles >= 10, `타일 ${tiles}개`)
  await shot(dpage, '22-result-desktop')

  // 공유 카드 저장 — 데스크톱은 항상 다운로드 경로를 탄다(공유 시트 미사용).
  await dpage.locator('text=DRAWMANTLE.GAME').scrollIntoViewIfNeeded()
  const dl = dpage.waitForEvent('download', { timeout: 15000 }).catch(() => null)
  await dpage.getByRole('button', { name: /이미지로 저장/ }).click()
  const download = await dl
  check(
    '공유 카드 · 이미지 저장 (다운로드)',
    !!download,
    download ? await download.suggestedFilename() : '다운로드 없음',
  )

  const doverflow = await dpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('데스크톱 가로 오버플로 없음', doverflow <= 0, `${doverflow}px`)
  check('데스크톱 · 콘솔 에러 없음', derrors.length === 0, derrors.slice(0, 2).join(' | '))

  await dctx.close()
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} 통과`)
if (failed.length) {
  console.log('실패:', failed.map((f) => f.name).join(', '))
  process.exit(1)
}
