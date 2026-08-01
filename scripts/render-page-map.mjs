// 구조도.png 재생성 — 원본은 scripts/sitemap.html (앱 기준으로 유지·수정).
// 사용법: node scripts/render-page-map.mjs [입력.html] [출력.png]
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const [htmlPath = 'scripts/sitemap.html', outPath = '구조도.png'] = process.argv.slice(2)

const require = createRequire(pathToFileURL(`${process.cwd()}/package.json`).href)
const { chromium } = require('playwright-core')

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(htmlPath).href)
// 웹폰트(Archivo)까지 로드된 뒤에 찍는다. 오프라인이면 시스템 폰트로 진행.
await page.evaluate(() => document.fonts.ready).catch(() => {})
await page.waitForTimeout(400)
await page.screenshot({ path: outPath, fullPage: true })
await browser.close()
console.log('saved', outPath)
