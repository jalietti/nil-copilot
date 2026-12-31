import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { totpCode } from '../totp'

// The core athlete flow in a real browser against the production build,
// local Supabase (reset to supabase/seed.sql), and a mock Anthropic API.
// Discovery (Tavily + Inngest) is covered by unit tests and eval:discovery.

const MAILPIT = 'http://127.0.0.1:54324'
const SEED_PASSWORD = 'nilcopilot-local'

// Fail any test whose pages trip the Content-Security-Policy.
function watchCsp(page: Page): string[] {
  const violations: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) {
      violations.push(msg.text())
    }
  })
  return violations
}

// Automated WCAG A/AA checks. They catch contrast, labels and structure, not
// everything: keyboard and screen-reader use still needs a person.
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const summary = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, page.url()).toEqual([])
}

async function logIn(page: Page, email: string, password = SEED_PASSWORD) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.waitForURL('**/dashboard')
}

async function confirmationLink(email: string, atLeast = 1): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    const { messages } = (await res.json()) as { messages: { ID: string }[] }
    // Newest first; wait until the expected number of emails has arrived.
    if (messages.length >= atLeast) {
      const message = await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()
      const href = (message.HTML as string).match(/href="([^"]+)"/)?.[1]
      if (href) return href.replace(/&amp;/g, '&')
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`No confirmation email for ${email}`)
}

test('new athlete: signup, confirmation, visa step, interview with consent', async ({ page }) => {
  const csp = watchCsp(page)
  const email = `e2e-${Date.now()}@example.test`

  await page.goto('/signup')
  await expectAccessible(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('e2e-password-123')
  await page.getByRole('checkbox', { name: /agree to the Terms/ }).check()
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await confirmationLink(email)

  // Before confirming: logging in says to confirm, and a fresh email can be
  // requested.
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('e2e-password-123')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('Confirm your email first')).toBeVisible()
  // Supabase allows one email per address per max_frequency (1s locally).
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Resend confirmation email' }).click()
  await expect(page.getByText(/Sent a new confirmation link/)).toBeVisible()

  await page.goto(await confirmationLink(email, 2))
  await page.waitForURL('**/onboarding')

  // Onboarding is one 4-step flow: about you, citizenship/visa, interests,
  // deal preferences.
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Add your name')).toBeVisible()
  await page.getByLabel('Full name').fill('Riley Test')
  await expect(page.getByText('Pick one to continue')).toBeVisible()
  await page.getByRole('radio', { name: 'Yes' }).check()
  await expectAccessible(page)
  await page.getByLabel('School', { exact: true }).fill('Test State University')
  await page.getByLabel('Sport', { exact: true }).fill('Swimming')
  await page.getByLabel('Instagram').fill('1.2k')
  await page.getByRole('button', { name: 'Continue' }).click()

  // The visa step can't be skipped and shows real guidance.
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.getByRole('radio', { name: 'International student (F-1 visa)' }).check()
  await expect(page.getByText('Brand deal income on an F-1 visa needs real care')).toBeVisible()
  await expect(page.getByText('not legal or immigration advice')).toBeVisible()
  await expect(page.getByText('Anonymous brand-response outcomes')).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.getByLabel('What are you genuinely into?').fill('open water swimming, reef-safe sunscreen')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('How your answers are used')).toBeVisible()
  await page.getByRole('button', { name: 'Finish and find brands' }).click()
  await page.waitForURL(/\/brands/)
  // Finishing starts the first search. The job runner isn't running in this
  // suite, so the attempt shows up as a search that failed to start.
  await expect(page.getByText('That search didn’t finish')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Find brands' })).toBeVisible()

  // Values pre-filled from the interview; editable in the Tune search drawer.
  await page.getByRole('button', { name: 'Tune search' }).click()
  const lookingFor = page.locator('section').filter({ hasText: "What you're looking for" })
  await expect(lookingFor.getByText('(from your interview)')).toBeVisible()
  await expect(lookingFor.getByText('ocean conservation')).toBeVisible()
  await lookingFor.getByRole('button', { name: 'Edit' }).click()
  await lookingFor.getByLabel(/Values brands should share/).fill('ocean conservation\nwomen-owned')
  await lookingFor.getByLabel(/Industries you'd like to work in/).fill('specialty coffee')
  await lookingFor.getByRole('button', { name: 'Save' }).click()
  await expect(lookingFor.getByText('women-owned')).toBeVisible()
  await expect(lookingFor.getByText('specialty coffee')).toBeVisible()
  await expect(lookingFor.getByText('(from your interview)')).toBeHidden()

  expect(csp).toEqual([])
})

test('seeded athlete: follow-up prompt, draft, regenerate, edit, reply, counter, done', async ({ page }) => {
  const csp = watchCsp(page)
  await logIn(page, 'maya@example.test')

  await expectAccessible(page)

  // A deal sent a week ago with no reply logged gets the prompt.
  const prompt = page.getByRole('listitem').filter({ hasText: 'since you emailed Tidewater Sun' })
  await expect(prompt).toBeVisible()

  // Draft outreach for a match with an email: the editor must fill at once
  // (regression: it used to stay empty until a reload).
  // Matches are a ranked list; drafting happens from the selected scouting report.
  await page.goto('/brands')
  await page.getByRole('link', { name: /Glass Reef/ }).click()
  await page.waitForURL(/match=/)
  await expect(page.getByRole('heading', { name: /Glass Reef/ })).toBeVisible()
  await page.getByRole('button', { name: 'Draft outreach' }).click()
  // One click opens the deal with the email already written.
  await page.waitForURL('**/deals/**')
  const body = page.getByLabel('Body')
  await expect(body).toHaveValue(/E2E OUTREACH DRAFT/)
  // Before anything is sent, nothing on the page says or assumes it was.
  await expect(page.getByText('Send outreach', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Outreach sent')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Paste a new reply' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Email sent' })).toHaveCount(0)
  await expectAccessible(page)
  await expect(page.getByText('Visa check')).toBeHidden()
  await expect(page.getByRole('heading', { name: /Before you/ })).toHaveCount(0)
  const gmail = page.getByRole('link', { name: 'Open in Gmail' })
  await expect(gmail).toHaveAttribute(
    'href',
    /^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=press%40glassreef\.test&su=E2E%20outreach%20subject/,
  )
  await expect(page.getByRole('button', { name: 'Copy email' })).toBeVisible()
  const mailto = page.getByRole('link', { name: 'open your mail app' })
  await expect(mailto).toHaveAttribute('href', /^mailto:press@glassreef\.test\?subject=E2E%20outreach%20subject/)

  // Try another version replaces the draft in place.
  await page.getByRole('button', { name: 'Try another version' }).click()
  await expect(body).toHaveValue(/E2E ALTERNATE DRAFT/)

  // Edit and save: the draft is marked as edited by the athlete.
  await body.fill('My own words for Glass Reef.')
  await page.getByRole('button', { name: 'Save edits' }).click()
  await expect(page.getByText(/edited by you/)).toBeVisible()
  await expect(gmail).toHaveAttribute('href', /My%20own%20words/)
  await expect(mailto).toHaveAttribute('href', /My%20own%20words/)

  // Sent -> reply pasted -> counter drafted.
  // Opening the email puts "Email sent" front and center, and it's still there
  // after a reload (phones often drop the page while the mail app is open).
  // A double tap must not land on it and mark an unsent email as sent.
  const desktop = page.viewportSize()!
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('link', { name: 'Open in my email' }).dblclick()
  const emailSent = page.getByRole('button', { name: 'Email sent' })
  await expect(emailSent).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Draft ready', { exact: true })).toBeVisible()
  // Same on desktop, with the button just above the bottom of a short window.
  await page.setViewportSize({ width: desktop.width, height: 500 })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(emailSent).toHaveCount(0)
  await mailto.evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await mailto.dblclick()
  await expect(emailSent).toBeAttached()
  await expect(page.getByText('Draft ready', { exact: true })).toBeAttached()
  await page.setViewportSize(desktop)
  await page.reload()
  await expect(emailSent).toBeInViewport({ ratio: 1 })
  await expect(body).toHaveValue('My own words for Glass Reef.')
  // Colors are checked at rest, not midway through the buttons' 150ms fade.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  await expectAccessible(page)
  // Only the athlete's own tap marks it sent; then the peak moment.
  await emailSent.click()
  await expect(page.getByRole('heading', { name: 'Sent. Nice work.' })).toBeVisible()
  await expect(page.getByText('Waiting', { exact: true })).toBeVisible()
  // After a reload the sent draft is history, not an editable draft.
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Sent\. Waiting on / })).toBeVisible()
  await expect(page.getByLabel('Body')).toHaveCount(0)
  await expect(page.getByText(/^Sent [A-Z][a-z]{2} \d+$/)).toBeVisible()
  // While waiting on the brand, the paste box sits in the action column with
  // the "Waiting on" panel, not under the conversation.
  await page
    .locator('section[aria-labelledby="draft-h"] #reply textarea')
    .fill('Hi Maya, we can send a mask and fins for two posts.')
  await page.getByRole('button', { name: 'Save reply' }).click()
  // The sent moment clears once a newer message lands.
  await expect(page.getByRole('heading', { name: 'Sent. Nice work.' })).toBeHidden()
  await expect(page.getByText('Reply received', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Draft my reply' }).click()
  await expect(page.getByLabel('Body')).toHaveValue(/E2E COUNTER DRAFT/)
  await expect(page.getByText('Negotiating', { exact: true })).toBeVisible()
  // A counter sent mid-negotiation (status stays negotiating) also leaves
  // the editor for good — the original bug. Someone who sent it another way
  // doesn't have to open it from here first.
  await page.getByRole('button', { name: 'I already sent it' }).click()
  await expect(page.getByRole('heading', { name: 'Sent. Nice work.' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Sent\. Waiting on / })).toBeVisible()
  await expect(page.getByLabel('Body')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /sent/i })).toHaveCount(0)
  // Maya is on an F-1 visa: once a deal is live, the DSO reminder shows.
  await expect(page.getByText('Visa check')).toBeVisible()
  await expect(page.getByText(/check it with your Designated School Official/)).toBeVisible()

  // The compliance check sits under it: one line until the deal is agreed,
  // then open on its own.
  const schoolStep = page.getByRole('heading', { name: /^Tell your school/ })
  const beforeYes = page.getByRole('heading', { name: /Before you say yes/ })
  await expect(beforeYes).toBeVisible()
  const visaBox = await page.getByText('Visa check').boundingBox()
  const checkBox = await beforeYes.boundingBox()
  expect(visaBox!.y).toBeLessThan(checkBox!.y)
  await expect(schoolStep).toBeHidden()
  await beforeYes.click()
  await expect(schoolStep).toBeVisible()
  await expect(page.getByRole('link', { name: /Open NIL Go/ })).toHaveAttribute('href', 'https://nilgo.com/')
  await beforeYes.click()
  await expect(schoolStep).toBeHidden()
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('button', { name: 'We agreed on a deal' }).click()
  await expect(page.getByRole('heading', { name: 'Deal agreed. Nice work.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Before you start/ })).toBeVisible()
  await expect(schoolStep).toBeVisible()
  await expect(page.getByText('Visa check')).toBeVisible()

  // Emails after agreeing never un-agree the deal; only the athlete can.
  const agreedHeading = page.getByRole('heading', { name: 'Deal agreed. Nice work.' })
  await page.getByRole('button', { name: 'Paste a new reply' }).click()
  await page.locator('#reply textarea').fill('Great, where should we ship the fins?')
  await page.getByRole('button', { name: 'Save reply' }).click()
  await page.getByRole('button', { name: 'Draft my reply' }).click()
  await expect(page.getByLabel('Body')).toHaveValue(/E2E AGREED REPLY/)
  await expect(page.getByRole('heading', { name: 'Your reply' })).toBeVisible()
  await page.reload()
  await expect(agreedHeading).toBeVisible()
  await expect(page.getByRole('heading', { name: /Before you start/ })).toBeVisible()
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('button', { name: 'This deal fell through' }).click()
  await expect(agreedHeading).toBeHidden()
  await expect(page.getByRole('heading', { name: 'You closed this one out' })).toBeVisible()
  await expect(page.getByLabel('Body')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Before you/ })).toHaveCount(0)

  // "I'm done with this one" from the dashboard prompt closes the deal.
  await page.goto('/dashboard')
  await prompt.getByRole('button', { name: "I'm done with this one" }).click()
  await expect(prompt).toBeHidden()
  // Closed and dead deals live behind the "Show past deals" disclosure.
  await page.getByRole('button', { name: /^Show past deals/ }).click()
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Tidewater Sun' }).getByText('Dead'),
  ).toBeVisible()

  expect(csp).toEqual([])
})

test('two-step login: turn it on, need a code to get back in, turn it off', async ({ page, browser }) => {
  const csp = watchCsp(page)
  await logIn(page, 'maya@example.test')
  await page.goto('/account')
  await page.getByRole('button', { name: 'Turn on two-step login' }).click()
  const key = await page.locator('code').innerText()
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel(/six-digit code/).fill('000000')
  await page.getByRole('button', { name: 'Turn it on' }).click()
  await expect(page.getByText(/code didn’t match/)).toBeVisible()
  await page.getByLabel(/six-digit code/).fill(totpCode(key))
  await page.getByRole('button', { name: 'Turn it on' }).click()
  await expect(page.getByRole('button', { name: 'Turn off two-step login' })).toBeVisible()

  // A new device with the right password gets no further than the code.
  const phone = await (await browser.newContext()).newPage()
  await phone.goto('/login')
  await phone.getByLabel('Email').fill('maya@example.test')
  await phone.getByLabel('Password').fill(SEED_PASSWORD)
  await phone.getByRole('button', { name: 'Log in' }).click()
  await phone.waitForURL('**/verify?**')
  await expectAccessible(phone)
  await phone.goto('/account')
  await phone.waitForURL('**/verify?next=%2Faccount')
  await phone.getByLabel('Six-digit code').fill('000000')
  await phone.getByRole('button', { name: 'Continue' }).click()
  await expect(phone.getByText(/code didn’t match/)).toBeVisible()
  await phone.getByLabel('Six-digit code').fill(totpCode(key))
  await phone.getByRole('button', { name: 'Continue' }).click()
  await phone.waitForURL('**/account')

  // Another device waits at the code page while two-step login is turned off
  // (support does the same for a lost phone): any code now lets it carry on.
  const laptop = await (await browser.newContext()).newPage()
  await laptop.goto('/login')
  await laptop.getByLabel('Email').fill('maya@example.test')
  await laptop.getByLabel('Password').fill(SEED_PASSWORD)
  await laptop.getByRole('button', { name: 'Log in' }).click()
  await laptop.waitForURL('**/verify?**')

  await phone.getByRole('button', { name: 'Turn off two-step login' }).click()
  await phone.getByRole('button', { name: 'Yes, turn it off' }).click()
  await expect(phone.getByRole('button', { name: 'Turn on two-step login' })).toBeVisible()
  await laptop.getByLabel('Six-digit code').fill('123456')
  await laptop.getByRole('button', { name: 'Continue' }).click()
  await laptop.waitForURL('**/dashboard')
  await laptop.context().close()
  await phone.context().close()
  expect(csp).toEqual([])
})

test('someone who isn’t a school athlete: agrees to the terms, onboards without a school', async ({ page }) => {
  const csp = watchCsp(page)
  await page.goto('/login')
  await page.getByLabel('Email').fill('new@example.test')
  await page.getByLabel('Password').fill(SEED_PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()

  // No version of the terms on record: nothing opens until they agree.
  await page.waitForURL('**/agree')
  await expectAccessible(page)
  await page.goto('/brands')
  await page.waitForURL('**/agree')
  await page.getByRole('checkbox', { name: /agree to the Terms/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForURL('**/onboarding')

  await page.getByLabel('Full name').fill('Sam Example')
  await page.getByRole('radio', { name: 'No' }).check()
  await expect(page.getByLabel('School', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue' }).click()
  // The citizenship step is for everyone.
  await expect(page.getByRole('heading', { name: 'Citizenship and visa' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.getByRole('radio', { name: 'US citizen' }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: "What you're into" })).toBeVisible()

  expect(csp).toEqual([])
})

test('public pages: reachable signed out, accessible in light and dark, with a skip link', async ({ page, request }) => {
  const csp = watchCsp(page)
  for (const path of ['/', '/sample-report', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/accessibility']) {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.goto(path)
      expect(new URL(page.url()).pathname).toBe(path)
      await expectAccessible(page)
    }
  }

  await page.goto('/')
  await page.getByRole('link', { name: 'See a sample report' }).click()
  await expect(page.getByRole('heading', { name: 'A sample scouting report.' })).toBeVisible()
  await page.getByRole('link', { name: 'Start your scouting report' }).click()
  await expect(page).toHaveURL(/\/signup$/)

  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await expect(skip).toHaveAttribute('href', '#main')
  await expect(page.locator('main#main')).toHaveCount(1)

  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /deals/')
  expect(await (await request.get('/sitemap.xml')).text()).toContain('/accessibility')
  expect(await (await request.get('/.well-known/security.txt')).text()).toContain('Contact: mailto:')
  const image = await page.locator('meta[property="og:image"]').getAttribute('content')
  const preview = await request.get(new URL(image!).pathname)
  expect(preview.headers()['content-type']).toBe('image/png')

  const home = await request.get('/')
  expect(home.headers()['x-powered-by']).toBeUndefined()
  expect(home.headers()['cross-origin-opener-policy']).toBe('same-origin')
  expect(csp).toEqual([])
})
