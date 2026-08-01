import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const [htmlPath, outPath] = process.argv.slice(2)

const require = createRequire(pathToFileURL(`${process.cwd()}/package.json`).href)
const { chromium } = require('playwright-core')

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 960, height: 900 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(htmlPath).href)
await page.waitForFunction(() => window.__done === true, undefined, { timeout: 30000 })
await page.waitForTimeout(300)
await page.locator('#shot').screenshot({ path: outPath })
await browser.close()
console.log('saved', outPath)
