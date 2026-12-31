// Draws the picture shown when someone shares a link to the site, using the
// site's own fonts, and saves it as src/app/opengraph-image.png.
// Run it with the app running: node scripts/link-preview.mjs [url]
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://localhost:3000'

const card = `
<div style="width:1200px;height:630px;box-sizing:border-box;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between;background:#16212a;color:#e7ecef">
  <div style="font:700 40px var(--font-barlow-condensed);text-transform:uppercase">Rookie Pitch</div>
  <div style="font:700 136px/0.93 var(--font-barlow-condensed);text-transform:uppercase;letter-spacing:-0.01em">Brand deals<br>that fit who<br><span style="color:#f08a99">you are.</span></div>
  <div style="font:italic 400 40px var(--font-instrument-serif)">Made by athletes, for athletes. Open to anyone.</div>
</div>`

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  const response = await page.goto(url)
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status()}`)
  await page.evaluate((html) => {
    document.body.innerHTML = html
  }, card)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'src/app/opengraph-image.png' })
} finally {
  await browser.close()
}
