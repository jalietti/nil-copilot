---
name: run-nil-copilot
description: Build, run, start, drive and screenshot the Rookie Pitch web app locally. Use when asked to run or start the app, verify a change in the real app, click through a flow, take a screenshot of a screen, or call a src/lib function directly.
---

Rookie Pitch is a Next.js app on Supabase. `start.sh` launches it against the local
Supabase stack and a canned-answer AI mock, so a run never spends API credits.
`driver.mjs` then drives it in headless Chromium.

Paths are relative to the repo root. Verified on macOS.

## Prerequisites

Node 24, Docker running, and once per clone:

```bash
npm install
npx playwright install chromium
```

## Run (agent path)

```bash
bash .claude/skills/run-nil-copilot/start.sh        # returns when http://localhost:3100 serves
node .claude/skills/run-nil-copilot/driver.mjs <<'EOF'
login
wait since you emailed Tidewater Sun
goto /brands
click Glass Reef
click Draft outreach
click Draft outreach email
value Body = E2E OUTREACH DRAFT
ss draft
phone
view draft-phone
EOF
bash .claude/skills/run-nil-copilot/start.sh stop
```

The driver prints each screenshot's path: open it and look. It exits 1 if a command
fails (it saves `failure.png`), or on any console error, page error or HTTP 5xx.
`next dev` reloads code changes, so keep the app up while editing.

| Command | What it does |
| --- | --- |
| `login [email]` | Log in as a seeded athlete (default `maya@example.test`; `new@example.test` lands on onboarding) |
| `goto <path>` | Open a path |
| `click <name>` | Click a button or link by its visible name (exact match first) |
| `fill <label> = <value>` | Type into a field |
| `value <label> = <text>` | Wait until a field contains text |
| `wait <text>` / `gone <text>` | Wait until text is visible / hidden |
| `phone` / `desktop` | Switch to 375px / 1280px wide |
| `ss [name]` / `view [name]` | Screenshot the full page / only what's on screen |
| `text` | Print the page's text |

Seeded deals to open directly: `/deals/d0000000-0000-4000-8000-00000000000N`, where N is
1 draft, 2 waiting, 3 reply received, 4 negotiating, 5 agreed, 6 dead.

The flow above changes data, so it works once per seed. Start over with:

```bash
npm run db:reset     # wipes the local database back to supabase/seed.sql
```

## Direct invocation

For logic in `src/lib`, skip the browser. The `@/` alias works from a file in the repo:

```bash
cat > probe.ts <<'EOF'
import { buildMailtoUrl } from '@/lib/mailto'
console.log(buildMailtoUrl({ to: 'a@b.test', subject: 'Hi', body: 'One\nTwo' }))
EOF
npx tsx probe.ts; rm probe.ts
```

## Run (human path)

`npm run dev:local` serves http://localhost:3000, but uses the real API keys in
`.env.local`, so drafting costs money.

## Test

`docs/testing.md` lists every suite. `npm run test:e2e` also resets the local database.

## Gotchas

- **Drafts are canned.** They read "E2E OUTREACH DRAFT". To judge real AI output, use the
  human path. Brand discovery doesn't run here: it needs Tavily and Inngest.
- **`wait` matches loosely.** It ignores case and matches part of a sentence, so
  `wait Before you start` still passes on an agreed deal when that heading is missing.
  Wait for text that appears once, and break the behavior once to see the check fail.
- **On phones, use `view`, not `ss`.** A full-page shot draws the fixed bottom bar
  across the middle of the page.
- **Don't run `npm run dev` at the same time.** Next.js allows one dev server per folder.
- **`next dev` may rewrite `AGENTS.md`.** That's expected; its own text says to commit it.
