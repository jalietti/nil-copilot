# Threat model

What Rookie Pitch protects, from whom, and which risks we accept. Read it before
changing auth, database policies, logging, or what gets sent to another service.

## What's worth protecting, in order

1. **Citizenship or visa status, above all when linked to deals.** It can't be
   un-revealed, and "on a student visa" next to "agreed to a paid deal" could be
   used against an athlete.
2. **Deal terms, drafts and pasted brand replies.** A leak hurts an athlete's
   bargaining position and can raise questions at their school.
3. **Account access.** Getting into an account exposes both of the above.

## Who might expose or attack it, most likely first

1. **Us, by mistake:** a wrong database policy, a leaked key, or real data in a log,
   screenshot or commit. The browser reads the database directly and the repo is
   public, so one mistake can reach everyone.
2. **A curious insider:** a signed-in athlete trying to see someone else's deals.
3. **An outside attacker:** scanning public apps, or reusing passwords leaked elsewhere.
4. **Bots:** mass sign-ups to spend our AI and search budget or send junk email.

## What defends it

| Risk | Defense |
| --- | --- |
| One athlete reads another's data | Row-level security on every table with athlete data, plus least-privilege grants, tested in-process and through the real API ([ADR 2](adr/0002-supabase-as-the-single-backend.md)) |
| Data reaches a brand | Nothing is sent for the athlete; they press send in their own email ([ADR 1](adr/0001-athlete-sends-outreach-via-mailto.md)) |
| Visa status spreads | It's left out of AI drafting prompts and never shared with brands |
| Data leaks through monitoring | Sentry and PostHog events are scrubbed before they're sent (`src/lib/observability/scrub.ts`) |
| One athlete's outcomes leak to others | Brand outcomes hold brand-level facts only, readable by the server alone ([ADR 4](adr/0004-brand-outcomes-may-only-reorder-matches.md)) |
| Injected scripts | A per-request nonce Content-Security-Policy |
| Keys leak | Keys stay in environment variables; `.env*` files are gitignored |
| Bots sign up or guess passwords | Turnstile bot check that Supabase Auth verifies itself, email confirmation, and Supabase's rate limits |
| Someone runs up the AI or search bill | Daily limits per account and across the site, claimed in the database before each call; if the check fails, no call is made |
| A password is stolen or guessed | Passwords found in known leaks are refused. Two-step login is optional; once on, the database shows nothing until the code is entered (`0019`) |
| A brand's website is used to reach private systems | Logos and contact pages are fetched through one guard (`guardedFetch` in `src/lib/brand-logo.ts`): https only, private addresses refused on every redirect, the connection pinned to the address that was checked, and limits on time and size |
| A web page or pasted reply tries to steer the AI | The AI has no tools and sends nothing. Its answers are checked against a fixed shape and shown as plain text, and the person reads every draft before sending it |
| Oversized data | Size and row limits in the database, not only in the forms |
| Page counts identify someone | Ids and query strings are removed from page addresses before they're counted |

## Risks we accept

- **Our providers hold athlete data.** Supabase stores it, and Anthropic receives the
  profile details and deal thread each draft needs. The privacy policy says so.
- **We can't protect an athlete's own email or devices.** Outreach and replies live in
  their inbox, outside the app.
- **Two-step login is a choice, not a rule.** Someone who skips it relies on their password
  alone. Requiring it would lock out people who lose their phone.
- **Brands can do what they like with what an athlete sends them.**

## Rules that follow

- A new table with athlete data ships with its policies (including the second-step one
  from `0019`), grants and an isolation test.
- Never send visa status to a new service, log or prompt.
- Screenshots, fixtures and examples use the fictional seed data only.
- This repo is public: report unfixed weaknesses to the owner, not in a file, issue,
  commit or pull request.
