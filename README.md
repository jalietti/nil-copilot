# Rookie Pitch

[![CI](https://github.com/jalietti/nil-copilot/actions/workflows/ci.yml/badge.svg)](https://github.com/jalietti/nil-copilot/actions/workflows/ci.yml)

**An AI copilot that finds brands that fit who you are and drafts the emails, from the
first pitch to the counteroffer. You send every one yourself. Made by athletes, for
athletes, and open to anyone.**

It started with a problem college athletes have: marketplaces show everyone the same
handful of generic brands, and agents aren't interested in small deals. Creators and
anyone else with a small following hit the same wall. Rookie Pitch researches real
brands that match what a person actually cares about, says why each one fits, and
drafts the outreach in their voice.

Built solo, end to end, and live at
[www.rookiepitch.com](https://www.rookiepitch.com). See what it makes without signing up:
[a sample scouting report](https://www.rookiepitch.com/sample-report).

| Home: who has the next move | Brand matches, researched live |
| --- | --- |
| ![Dashboard grouping deals by who has the next move](docs/images/dashboard.jpg) | ![Brand matches with a "why it fits you" explanation for each](docs/images/brand-matches.jpg) |

![A deal in negotiation: pasted brand reply, drafted counter, and a visa check for an international athlete](docs/images/deal-negotiation.jpg)

<sub>Screenshots use the local seed data: a fictional athlete and fictional brands.</sub>

## How it works

1. **Onboarding:** open sign-up with a bot check and email confirmation, then a
   citizenship/visa step. You don't need to play for a school; if you do, you also get
   the school and reporting rules that apply to you. Anyone on a visa gets real guidance
   on brand deal income, up front.
2. **Interview:** a short questionnaire about interests, brands already used,
   values and deal preferences. Claude turns it into search tags and a voice profile.
3. **Discovery:** a background job searches the web for brands that fit, reads
   their pages, has Claude judge the fit, and finds a working contact email. It
   reads the brand's own pages for that first, and copies the site's icon into
   Supabase Storage once, as its logo.
4. **Outreach:** Claude drafts the email; the athlete edits it and sends it from
   their own email: a prefilled Gmail compose window, a copy button, or a `mailto:` link.
5. **Negotiation:** the athlete pastes the brand's reply, and the copilot drafts a
   counter based on what the athlete said matters to them. Before they agree, a short
   checklist covers written terms, ad labels and taxes, plus school rules for school athletes.

## Architecture

```mermaid
flowchart LR
  A[Athlete's browser] -->|Server Components + Server Actions| N[Next.js on Vercel]
  A -->|supabase-js, RLS-enforced| S[(Supabase Postgres + Auth)]
  N --> S
  N -->|draft, interview| C[Anthropic API]
  N -->|discovery requested event| I[Inngest]
  I -->|checkpointed steps| D[discover-brands job]
  D --> T[Tavily search + extract]
  D --> C
  D -->|brands, matches| S
  A -.->|Gmail compose link, copy, or mailto: the athlete sends| M[Brand's inbox]
```

## Engineering highlights

- **The athlete always sends.** Outreach goes out through a handoff to the athlete's
  own email (Gmail compose link, copy, or `mailto:`), never
  through an API: no Gmail OAuth, no SMTP, no inbox access. This is a deliberate
  legal-positioning decision about athlete-agent laws, not a shortcut
  ([ADR 1](docs/adr/0001-athlete-sends-outreach-via-mailto.md),
  [ADR 5](docs/adr/0005-gmail-compose-and-copy-handoff.md)).
- **Row-level security is the security boundary.** The browser reads Postgres
  directly, so every table holding athlete data has RLS policies and
  least-privilege grants. Cross-athlete isolation is tested twice: in-process
  against every migration with PGlite, and through real Supabase Auth JWTs and
  PostgREST ([ADR 2](docs/adr/0002-supabase-as-the-single-backend.md)).
- **Discovery is a durable background job.** A run takes minutes, so it runs on
  Inngest with every external call in its own checkpointed step. Retries resume
  instead of restarting, and a partial unique index allows only one run per
  athlete at a time ([ADR 3](docs/adr/0003-brand-discovery-is-a-background-job-over-a-growing-cache.md)).
- **No hardcoded brand list.** Brands come from live research and build up in a
  shared cache, so the product gets cheaper and faster as more athletes use it.
- **Privacy-preserving learning.** Brand responsiveness is recorded by database
  triggers as brand-level facts only (no athlete, no message text), readable
  only by the server, and may only reorder matches, never add off-interest ones
  ([ADR 4](docs/adr/0004-brand-outcomes-may-only-reorder-matches.md)).
- **Fetching sites we don't control, safely.** Logos and contact pages come straight
  from brands' own sites, so every request goes through one guard: https only, no
  private addresses, the connection pinned to the address that was checked, and
  limits on time, size and redirects (`src/lib/brand-logo.ts`).
- **Drafts stick to what's known.** People sign these emails, so the prompts allow only
  what the person, the brand's page or the thread says. AI can still slip, so the screen
  says it wrote the draft and asks for a check of every line.
- **Cost controls.** Every Anthropic and Tavily call is recorded per athlete,
  with daily caps per person and across the whole site. Each paid action claims its
  place in the database before the call, so parallel requests can't slip past.
- **Measured AI quality.** `npm run eval:discovery` runs the real discovery
  pipeline against sample athlete profiles and reports matches per tag and
  contact-email hit rate, before and after any change.

## Tech stack

| Area | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Data and auth | Supabase: Postgres, Auth, row-level security |
| AI | Anthropic API (Claude) for interview normalization, fit evaluation and drafting |
| Web research | Tavily search and extract |
| Background jobs | Inngest |
| Hosting | Vercel |
| Login protection | Cloudflare Turnstile and optional two-step login, both enforced by Supabase; leaked passwords refused (Have I Been Pwned) |
| Observability | Sentry (errors), PostHog (product funnel), Vercel Web Analytics (page counts) |
| Testing | Vitest, PGlite, Playwright |

Why these, what was cut and what's deferred: [`docs/tech-stack.md`](docs/tech-stack.md).

## Testing

More than 600 unit and database tests, plus API-level RLS tests and Playwright end-to-end
tests. CI runs all of them, along with lint and a production build, on every push
and pull request.

| Command | What it proves |
| --- | --- |
| `npm test` | Unit logic, plus every migration's grants and RLS, run in-process on PGlite |
| `npm run test:rls` | Athlete A can't read or write athlete B's data through the real Supabase stack |
| `npm run test:e2e` | The core flow in Chromium: sign-up, onboarding, draft, send, paste reply, counter |
| `npm run eval:discovery` | Discovery quality against sample profiles (live, run by hand) |
| `npm run lint` / `npm run build` | ESLint / typecheck and production build |

Details: [`docs/testing.md`](docs/testing.md).

## Running it locally

Needs Node 24 and Docker.

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY / TAVILY_API_KEY to draft or run discovery
npm run dev:local            # starts local Supabase in Docker, then the app on :3000
```

Log in as the seeded athlete `maya@example.test` / `nilcopilot-local`. The seed
covers every screen state, so you can explore without spending API credits.

## Layout

| Path | What's there |
| --- | --- |
| `src/app/` | Routes, pages and server actions |
| `src/components/` | Shared UI |
| `src/lib/` | Business logic, validators and API clients |
| `src/inngest/` | Background jobs (brand discovery) |
| `supabase/` | Migrations and local seed data |
| `tests/` | Unit, database, RLS and end-to-end tests |
| `scripts/` | Local dev, evals and pilot operations |

## Project docs

- [`CONTEXT.md`](CONTEXT.md): domain glossary
- [`docs/adr/`](docs/adr/): architecture decision records
- [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md): what's protected, from whom, and the risks accepted
- [`docs/decisions.md`](docs/decisions.md): smaller decisions, one line each, with who made them
- [`docs/problem-framing-canvas.md`](docs/problem-framing-canvas.md) and
  [`docs/storyboard.md`](docs/storyboard.md): the problem and the user journey,
  written before any code
- [`docs/`](docs/): everything else

## Built with AI coding tools

I built this with Claude Code, and the repo shows how I keep an AI collaborator on
the rails rather than letting it improvise:

- [`CLAUDE.md`](CLAUDE.md) lists the hard product constraints (athlete-sends-only
  outreach, no extra vendors, no curated brand list) so they're never re-argued.
- [`.claude/skills/supabase-migration`](.claude/skills/supabase-migration/SKILL.md)
  is a checklist every schema change follows: write the migration, add isolation
  tests, regenerate types, then promote local → dev → prod.
- [`.claude/agents/ui-screen-builder.md`](.claude/agents/ui-screen-builder.md)
  is a scoped agent that may only restyle UI code and must pass typecheck, lint and tests.
- Feature work happens on branches and merges through pull requests gated by CI.

## License

All rights reserved. The source is public to read, but it isn't licensed for reuse.
