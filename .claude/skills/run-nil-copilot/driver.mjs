// Drives the running app in headless Chromium. Reads one command per line from
// stdin; see SKILL.md for the list. Exits 1 if a command fails or the browser
// reports an error, so a broken page can't pass silently.
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { chromium } from '@playwright/test'

const base = `http://localhost:${process.env.PORT ?? 3100}`
const shots = join(tmpdir(), 'nil-copilot-run', 'shots')
const TIMEOUT = 15_000
mkdirSync(shots, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
page.setDefaultTimeout(TIMEOUT)

const problems = []
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))
page.on('response', (r) => r.status() >= 500 && problems.push(`HTTP ${r.status()}: ${r.url()}`))

// "a = b" splits on the first " = ".
const pair = (arg) => {
  const at = arg.indexOf(' = ')
  if (at < 0) throw new Error('expected: <label> = <value>')
  return [arg.slice(0, at), arg.slice(at + 3)]
}

const visible = (text) => page.getByText(text).filter({ visible: true }).first()

async function shoot(name, fullPage) {
  const path = join(shots, `${name || 'page'}.png`)
  // caret: Playwright's default hides it with an inline style, which React
  // reports as a hydration mismatch. style: the dev badge covers the UI.
  await page.screenshot({ path, fullPage, caret: 'initial', style: 'nextjs-portal { display: none }' })
  console.log(path)
}

const commands = {
  async login(email) {
    await page.goto(`${base}/login`)
    await page.getByLabel('Email').fill(email || 'maya@example.test')
    await page.getByLabel('Password').fill('nilcopilot-local')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL((url) => url.pathname !== '/login')
  },
  goto: (path) => page.goto(base + path),
  // Exact accessible name first, so "Save" doesn't hit "Save reply".
  async click(name) {
    const find = (exact) =>
      page.getByRole('button', { name, exact }).or(page.getByRole('link', { name, exact })).filter({ visible: true })
    const loose = find(false).first()
    await loose.waitFor()
    await ((await find(true).count()) ? find(true).first() : loose).click()
  },
  async fill(arg) {
    const [label, value] = pair(arg)
    await page.getByLabel(label).filter({ visible: true }).first().fill(value)
  },
  async value(arg) {
    const [label, want] = pair(arg)
    const field = page.getByLabel(label).filter({ visible: true }).first()
    for (const end = Date.now() + TIMEOUT; Date.now() < end; await page.waitForTimeout(100)) {
      if ((await field.count()) && (await field.inputValue()).includes(want)) return
    }
    throw new Error(`"${label}" never contained "${want}"`)
  },
  wait: (text) => visible(text).waitFor(),
  gone: (text) => visible(text).waitFor({ state: 'hidden' }),
  phone: () => page.setViewportSize({ width: 375, height: 812 }),
  desktop: () => page.setViewportSize({ width: 1280, height: 900 }),
  async text() {
    console.log(await page.locator('body').innerText())
  },
  ss: (name) => shoot(name, true),
  view: (name) => shoot(name, false),
}

let failed = false
for await (const raw of createInterface({ input: process.stdin })) {
  const line = raw.trim()
  if (!line || line.startsWith('#')) continue
  const [name] = line.split(' ', 1)
  try {
    if (!Object.hasOwn(commands, name)) throw new Error('unknown command')
    await commands[name](line.slice(name.length).trim())
    console.log(`ok    ${line}`)
  } catch (e) {
    console.log(`FAIL  ${line}\n      ${e.message.split('\n')[0]}\n      at ${page.url()}`)
    await commands.ss('failure').catch(() => {})
    failed = true
    break
  }
}

await browser.close()
for (const p of new Set(problems)) console.log(`ERROR ${p}`)
process.exit(failed || problems.length ? 1 : 0)
