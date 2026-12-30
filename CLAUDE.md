# Rookie Pitch — Project Rules

Called NIL Copilot until 2026-12-30. The GitHub repo, the Vercel, Supabase and Inngest
projects, the local seed password and the skill names keep the old name on purpose:
renaming them would break links or disconnect services.

@AGENTS.md

Planning docs: `docs/problem-framing-canvas.md`, `docs/storyboard.md`, `docs/tech-stack.md`.
Read them before proposing architecture changes. The constraints below are settled
decisions — do not re-derive, relitigate, or "improve" them.

## Hard constraints

- **Outreach is never auto-sent.** Brand outreach and negotiation emails go out via
  handoff only (a prefilled Gmail compose link, copy-to-clipboard, or `mailto:`;
  ADR 5): the copilot drafts, the athlete's own email opens or they paste it there,
  and the athlete clicks send themselves. This is a permanent legal-positioning
  decision, not a v1 stopgap. Never add Gmail OAuth send, SMTP send, or any other
  send-on-behalf path for outreach. No inbox read access, ever.
- **Copilot, not agent.** The athlete is always the sender and final approver of
  everything outbound. Nothing is transmitted to a brand without an explicit athlete
  action.
- **No Clerk, no Pinecone, no Upstash-as-cache.** Supabase covers all three:
  Supabase Auth for auth, `pgvector` (later) for vector search, and a Postgres table
  for the brand cache. Do not introduce these vendors.
- **Brand discovery is live research + a growing cache.** Candidate brands come from
  live web research (Tavily) and accumulate in the `brands` table. Never ship a
  hardcoded or hand-curated brand list. (Mocked fixtures in tests are fine.)
- **Resend is for platform email only** (signup confirmation, match notifications,
  support) — never for brand outreach or negotiation emails.
- **Brand outcomes may only reorder, never expand, an athlete's matches.** The
  `brand_outcomes` table (did any athlete get a reply, did any deal reach
  `agreed`, which contact email worked) is stored now for post-pilot ranking.
  When ranking is built, brand responsiveness may only reorder candidates that
  already match the athlete's stated interests — it may never inject an
  off-interest brand. It stays brand-level facts only: never reply or draft
  text, never which athlete, never readable by athletes.
- **Citizenship/visa onboarding is required.** Onboarding asks citizenship/visa
  status early and shows real guidance for international athletes (with a clear
  "not legal advice — talk to your DSO/international office" disclaimer). Never
  remove or bury this step.

Read `docs/THREAT_MODEL.md` before changing auth, database policies, logging, or what
is sent to another service.
Read `docs/DESIGN.md` before changing a screen or anything the app says.

## Quality bar

**Solid:** tests for logic, plan multi-file changes, one code review per branch,
before it's pushed for a pull request. The app has real pilot users.

## Visibility

**Public:** anyone can read every file, commit message, issue and pull request.

## Dev guide

**No:** the README, `docs/tech-stack.md` and `docs/adr/` cover it.

## Commands and layout

- `npm test` (unit + database tests), `npm run lint`, `npm run build`. The suites that
  need Docker, and what each one proves: `docs/testing.md`.
- To run the app and check a change in it, use the `run-nil-copilot` skill.
- `npm run test:e2e` and `npm run db:reset` wipe the local database back to the seed.
- `src/app` routes and server actions · `src/components` shared UI · `src/lib` logic
  and clients · `src/inngest` background jobs · `supabase/migrations` schema ·
  `tests` every suite.
- Work on a branch. Never push to `main`, and merge a pull request only when the
  owner asks for that one.

## Stack (v1)

Next.js (App Router, TypeScript) on Vercel · Supabase (Postgres, Auth, storage,
brand cache) · Anthropic API (model constant in `src/lib/anthropic.ts`) · Tavily
(search + extract) · Inngest (background jobs — discovery must not run in a
synchronous request; it exceeds Vercel function limits) · Vitest.

Deferred, in `docs/tech-stack.md` order: Stripe, Cloudflare, pgvector matching,
dedicated vector DB, Upstash Redis, LLM spend dashboard.

## Secrets

Keys live in `.env.local` (gitignored) only — never hardcoded. `.env.example`
tracks the required variable names with empty values. If a secret ever lands in a
commit, say so immediately and treat the key as compromised.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (jalietti/nil-copilot) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
