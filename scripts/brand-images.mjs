// Draws the pictures made from the logo and saves them in src/app:
//   opengraph-image.png  what people see when someone shares a link
//   favicon.ico          the browser tab icon
// Run it with the app running, since it uses the site's own fonts:
//   node scripts/brand-images.mjs [url]
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { LOGO_MARK } from '../src/lib/logo-mark.ts'

const url = process.argv[2] ?? 'http://localhost:3000'
const FAVICON_SIZES = [16, 32, 48, 256]

const mark = (attributes) =>
  `<svg viewBox="${LOGO_MARK.viewBox}" ${attributes}><path d="${LOGO_MARK.path}" transform="${LOGO_MARK.transform}" fill="currentColor" fill-rule="evenodd"/></svg>`

const linkPreview = `
<div style="width:1200px;height:630px;box-sizing:border-box;padding:60px 72px;display:flex;flex-direction:column;justify-content:space-between;background:#16212a;color:#e7ecef">
  <div style="display:flex;align-items:center;gap:16px;font:700 46px/1 var(--font-barlow-condensed);text-transform:uppercase">${mark('height="62"')}Rookie Pitch</div>
  <div style="font:700 136px/0.93 var(--font-barlow-condensed);text-transform:uppercase;letter-spacing:-0.01em">Brand deals<br>that fit who<br><span style="color:#f08a99">you are.</span></div>
  <div style="font:italic 400 40px var(--font-instrument-serif)">Made by athletes, for athletes. Open to anyone.</div>
</div>`

// The card nearly fills the square, or its R is lost at 16px.
const favicon = (size) =>
  `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:#a8283c;color:#fff;border-radius:20%">${mark('height="94%"')}</div>`

// An .ico is a short index followed by the images, which may be PNGs.
function ico(images) {
  const index = Buffer.alloc(6 + images.length * 16)
  index.writeUInt16LE(1, 2)
  index.writeUInt16LE(images.length, 4)
  let offset = index.length
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16
    index.writeUInt8(size % 256, entry)
    index.writeUInt8(size % 256, entry + 1)
    index.writeUInt16LE(1, entry + 4)
    index.writeUInt16LE(32, entry + 6)
    index.writeUInt32LE(png.length, entry + 8)
    index.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([index, ...images.map(({ png }) => png)])
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  const response = await page.goto(url)
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status()}`)

  const draw = async (html) => {
    await page.evaluate((content) => {
      document.documentElement.style.background = 'transparent'
      document.body.style.background = 'transparent'
      document.body.innerHTML = content
    }, html)
    await page.evaluate(() => document.fonts.ready)
    return page.locator('body > div').screenshot({ omitBackground: true })
  }

  writeFileSync('src/app/opengraph-image.png', await draw(linkPreview))
  const images = []
  for (const size of FAVICON_SIZES) images.push({ size, png: await draw(favicon(size)) })
  writeFileSync('src/app/favicon.ico', ico(images))
} finally {
  await browser.close()
}
