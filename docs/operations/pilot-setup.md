# Production setup — owner checklist

Everything here is a dashboard or account action only the owner can do. Work
top to bottom; each step depends on the ones before it. Budget ~2 hours.

**Rule for every secret below:** generate a fresh production value. Never
reuse a key from `.env.local` or local development.

You'll need: the GitHub repo (`jalietti/nil-copilot`), Node 24, and accounts
at Vercel, Supabase, Inngest, Sentry, PostHog, Anthropic, and Tavily.

**Shortcuts** (after `npx supabase login` and `npx vercel login` once):

| Command | Replaces |
| --- | --- |
| `npm run pilot:db-push -- <ref>` (`--adopt-existing` if 0001 was applied by hand) | Step 2's link + push |
| `npm run pilot:vercel-env -- <prod-ref>` | Step 7: fetches the Supabase values, prompts (hidden) for the rest |
| `npm run pilot:verify -- --url <app url> --project-ref <prod-ref>` | Most of step 9: pages, security headers, email confirmation, Inngest keys, migrations, anon lockout |

---

## 1. Create the Vercel project (don't deploy yet)

1. vercel.com → **Add New… → Project** → import `jalietti/nil-copilot`.
2. Framework preset: **Next.js** (auto-detected). Leave build/output settings
   at their defaults. Root directory: the repo root.
3. **Don't deploy yet.** If Vercel starts a first build anyway, let it fail;
   it has no env vars. You'll redeploy in step 7.
4. Note the production URL Vercel assigns (e.g. `https://nil-copilot.vercel.app`).
   Below this is called `$APP_URL`. If you attach a custom domain, use that
   instead everywhere `$APP_URL` appears.
5. **Settings → Deployment Protection → Vercel Authentication: Disabled.**
   Inngest calls each deployment's own URL (`nil-copilot-<id>-….vercel.app`);
   with Vercel's login in front of those, discovery runs sit "queued" forever
   with no error. The app has its own login and the Inngest endpoint only
   accepts signed requests. `pilot:verify` checks this.

## 2. Create the production Supabase project and apply migrations

1. supabase.com → **New project**. Pick a region near your users (e.g.
   `us-west-1` / `us-east-1`) and generate a strong database password. Save the
   password in your password manager, not in the repo.
2. Apply every migration in `supabase/migrations/` (0001 → 0020 as of this writing, in order) from
   your laptop:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>   # ref is in the project URL: https://supabase.com/dashboard/project/<project-ref>
   npx supabase db push                            # prompts for the database password
   ```

   `db push` must list every file in `supabase/migrations/` (0001 through 0020) and finish without errors.
3. Check it worked (**SQL Editor**):

   ```sql
   select count(*) from public.usage_claims;          -- 0, and no error (0018 applied)
   select column_name from information_schema.columns
    where table_name = 'messages' and column_name = 'sent_at';  -- 1 row (0015 applied)
   select count(*) from pg_policies where policyname like '%_second_step';  -- 6 (0019 applied)
   select public.keepalive();                         -- a timestamp (0016 applied)
   select public from storage.buckets where id = 'brand-logos';  -- true (0017 applied)
   ```

   Logos arrive only through discovery: a brand gets one the next time a
   discovery run stores it or picks it from the cache. Brands already sitting
   behind existing matches or deals keep their initials until then (there is
   no backfill job).

4. Where the keys come from (**Project Settings → API Keys**, plus **Data API**
   for the URL):

   | Env var | Where |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL, `https://<project-ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The **publishable** key (`sb_publishable_…`), or the legacy `anon` key |
   | `SUPABASE_SERVICE_ROLE_KEY` | The **secret** key (`sb_secret_…`), or the legacy `service_role` key. Server-only; never paste it anywhere public |

## 3. Supabase Auth: email confirmation and URLs

1. **Authentication → Sign In / Providers → Email**: Enable email provider ON,
   **Confirm email ON**. Disable every other provider.
2. **Connect a custom SMTP sender first** — Supabase's built-in sender only
   delivers to your own team's addresses, about 2 emails per hour for the
   whole project, so athletes would never get their confirmation link. For
   the pilot (no domain yet) use a dedicated Gmail account:
   - Create it (e.g. `nilcopilot.team@gmail.com`), turn on 2-Step
     Verification, then create an App Password at
     myaccount.google.com/apppasswords.
   - **Authentication → Emails → SMTP Settings**: enable custom SMTP. Host
     `smtp.gmail.com`, port `587`, username = the Gmail address, password =
     the App Password, sender email = the Gmail address, sender name
     `Rookie Pitch`.
   - **Authentication → Rate Limits**: emails per hour → `30`.
   This sender is platform email only (confirmations, password resets) —
   never brand outreach. Gmail allows about 500 emails a day; with your own
   domain, use Resend instead (step 8). Keep Confirm email ON: signup is open,
   and confirmation is what ties an account to a real inbox.
3. **Authentication → URL Configuration** (confirmation and password-reset
   links use it; without it they point at localhost):
   - Site URL: `$APP_URL`
   - Redirect URLs: add `$APP_URL/**` (the wildcard matters: password-reset
     links carry `?next=/reset-password`, and Supabase silently falls back
     to the Site URL for any link that doesn't match)

## 4. Inngest (background discovery jobs)

Discovery runs only through Inngest; it never runs inside a web request.

1. app.inngest.com → sign up and use the **Production** environment.
2. Easiest path: **Integrations → Vercel** → connect the `nil-copilot` Vercel
   project. This sets `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` in Vercel
   for you and re-syncs the app on every deploy.
3. Manual path (if you skip the integration):
   - **Manage → Event Keys → Create event key** → this is `INNGEST_EVENT_KEY`.
   - **Manage → Signing Key** → this is `INNGEST_SIGNING_KEY`.
   - After step 7's deploy: **Apps → Sync new app** → `$APP_URL/api/inngest`.
4. You'll confirm the sync in step 9: the app `nil-copilot` should show the
   function `discover-brands`.

## 5. Sentry (errors) and PostHog (pilot funnel)

**Sentry**
1. sentry.io → **Create project** → platform **Next.js** → name `nil-copilot`.
2. `NEXT_PUBLIC_SENTRY_DSN`: **Project Settings → Client Keys (DSN)**.
3. `SENTRY_ORG` / `SENTRY_PROJECT`: the org slug and project slug in the
   Sentry URL (`https://<org>.sentry.io/projects/<project>/`).
4. `SENTRY_AUTH_TOKEN`: **Settings → Auth Tokens → Create New Token**
   (organization token). This is only used at build time to upload source maps.
5. **Project Settings → Security & Privacy**: turn ON **Data Scrubber**,
   **Use Default Scrubbers**, and **Prevent Storing of IP Addresses**. The app
   already strips request bodies, cookies, headers, and user data before
   sending (`src/lib/observability/scrub.ts`); this is a second layer.

**PostHog**
1. posthog.com → create a project (US or EU cloud).
2. `POSTHOG_KEY`: **Project settings → Project API key** (`phc_…`).
3. `POSTHOG_HOST`: `https://us.i.posthog.com` (US) or `https://eu.i.posthog.com` (EU).
4. Events are sent server-side only, with no browser SDK and no session
   replay. Properties are ids, counts, enums, and booleans. See "What we're
   measuring" below for the insights to build.

## 6. Anthropic and Tavily keys

- `ANTHROPIC_API_KEY`: console.anthropic.com → the separate billing account for
  this app → **API Keys → Create Key** named `nil-copilot-prod`. Set a monthly
  spend limit under **Limits** as a backstop.
- `TAVILY_API_KEY`: app.tavily.com → **API Keys** → create a new key for
  production.

## 7. Set every env var in Vercel, then deploy

Vercel → project → **Settings → Environment Variables**. Scope each one to
**Production** (and Preview only if you want previews to work):

| Variable | Value from |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Step 2 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Step 2 |
| `SUPABASE_SERVICE_ROLE_KEY` | Step 2 (mark **Sensitive**) |
| `ANTHROPIC_API_KEY` | Step 6 (Sensitive) |
| `TAVILY_API_KEY` | Step 6 (Sensitive) |
| `INNGEST_EVENT_KEY` | Step 4 (already set if you used the integration) |
| `INNGEST_SIGNING_KEY` | Step 4 (already set if you used the integration; Sensitive) |
| `NEXT_PUBLIC_SENTRY_DSN` | Step 5 |
| `SENTRY_ORG` | Step 5 |
| `SENTRY_PROJECT` | Step 5 |
| `SENTRY_AUTH_TOKEN` | Step 5 (Sensitive) |
| `POSTHOG_KEY` | Step 5 |
| `POSTHOG_HOST` | Step 5 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Step 8 |

Leave unset: `RESEND_API_KEY` (not used by anything yet) and `COPILOT_MODEL`
(only an override for writing, not brand search; both default models live in
`src/lib/anthropic.ts`, and setting it blank would break drafting).

Then **Deployments → Redeploy** (or push to `main`). The build must succeed.
The `NEXT_PUBLIC_*` values are baked in at build time, so any change to them
needs another redeploy.

## 8. Domain, bot check and email

**Domain**
1. Vercel → project → **Settings → Domains** → add the domain (or buy one there;
   DNS is then set up for you). Make it the primary domain.
2. Supabase → **Authentication → URL Configuration**: Site URL = the new domain,
   and add `https://<domain>/**` to Redirect URLs. Keep the old address in the
   list until nobody uses it.
3. **Redeploy**, so the sitemap and link previews use the new domain.

**Bot check (Cloudflare Turnstile, free).** The order matters: switching on
Supabase's check before the site has the widget locks everyone out.
1. dash.cloudflare.com → **Turnstile → Add widget**: your domain and the
   `vercel.app` address, mode **Managed**.
2. Put the **site key** in Vercel as `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   (Production) and redeploy. The check appears on `/login`.
3. Only then: Supabase → **Authentication → Attack Protection** → enable
   CAPTCHA, choose Turnstile, and paste the **secret key**.

**Two-step login.** Supabase → **Authentication → Multi-Factor**: authenticator app
(TOTP) is **Enabled** (the default). It's free, and each person turns it on for
themselves from their Account page.

If someone is locked out, first ask whether they saved their setup key: it brings the
codes back on any authenticator app. If they didn't:
1. The request must come from the account's own email address. Reply to that address
   and wait for an answer, so a forged sender gets nowhere.
2. Ask for something only they would know from inside the app, like a brand they have
   a deal with. A stolen inbox must not be enough on its own.
3. Supabase → **Authentication → Users** → the person → remove their MFA factors. Their
   password then works alone, and they can set it up again.

**Email (Resend).** Add the domain at resend.com and create the DNS records it
lists. In Supabase → **Authentication → Emails → SMTP Settings** use host
`smtp.resend.com`, port `465`, username `resend`, password = a Resend API key with
sending access only. Then raise **Rate Limits → emails per hour** to fit.

**Page counts.** Vercel → project → **Analytics → Enable**, then redeploy.

**Spending.** The site-wide daily limits are in `src/lib/usage-guard.ts`; change them
with `GLOBAL_DAILY_DISCOVERY_RUNS`, `GLOBAL_DAILY_DRAFTS` and
`GLOBAL_DAILY_INTERVIEWS` in Vercel, then redeploy (`0` pauses one). Sentry tells you
when a limit is reached. To stop new accounts: Supabase → **Authentication → Sign In /
Providers → Allow new users to sign up** OFF.

## 9. Production smoke test (do this before sending anyone the link)

Use a real inbox you control.

1. [ ] Open `$APP_URL/signup`. The bot check shows and passes.
2. [ ] Sign up. You get "Check your email"; the email
   arrives within a minute, and its link lands you on
   onboarding (open it in the same browser).
3. [ ] Onboarding: choose **International student (F-1 visa)**. The amber
   visa guidance and the "not legal advice, talk to your DSO" disclaimer
   appear. Finish onboarding.
4. [ ] Interview: the "How your answers are used" note is visible. Submit.
   You land on Brands.
5. [ ] Click **Find new brands**. The button shows "Researching…". In Inngest
   (**Runs**) a `discover-brands` run starts. Within ~5 minutes, refresh
   Brands: matches appear, and at least one ideally shows **Draft outreach**
   enabled (it has a contact email).
6. [ ] Click **Find new brands** again while it's running: "A run is already
   in progress".
   Once it finishes, try **Search a specific direction** (e.g. "specialty
   coffee"): matches appear labeled "From your search".
7. [ ] Open a match with an email → **Draft outreach email**. The draft
   appears in the editor right away, with the optional "come back and paste
   their reply" note under it.
8. [ ] Click **Open in your email app**. Your mail client opens with the
   brand address, subject, and body filled in. **Don't send it.** Close the
   draft.
9. [ ] Log out, click **Forgot password?**, and reset your password from the
   email link. You land on the dashboard, and the new password works for
   log in.
10. [ ] Sentry: nothing new under Issues (or only errors you expect).
   Vercel → **Analytics** shows your visits, with `/deals/[id]` and never a real id.
   PostHog → **Activity**: `signed_up`, `interview_completed`, `discovery_run_started`,
   `discovery_run_completed`, `outreach_draft_generated`, and `mailto_clicked`
   showed up, with no email text or visa status in their properties.
11. [ ] Clean up: in Supabase **Authentication → Users**, delete your test
    user. Its profile, interview, deals, and messages cascade away.

Only after all eleven pass, share the link.

## 10. Post-pilot survey (Google Form)

1. forms.google.com → blank form "Rookie Pitch pilot — quick feedback".
   Suggested questions:
   - If Rookie Pitch disappeared tomorrow, how would you feel? (Very
     disappointed / Somewhat / Not really)
   - Would you open it on your own, without us nudging you? (Yes / Maybe / No)
   - Did it find at least one brand you'd genuinely want to work with? (Yes / No)
   - Did you send any outreach it drafted? If not, what stopped you?
   - Did the drafts sound like you? (1–5)
   - Anything confusing, broken, or missing? (paragraph)
   - Optional: your email if we can follow up.
2. **Settings → Responses**: turn OFF "Collect email addresses" (keep it
   optional via the last question).
3. **Where to link it:** the app has no survey link built in (deliberately
   out of scope). Send the form link directly to each athlete, by text or the
   team group chat, at the end of the pilot (about 2–3 weeks in), and once
   more a few days later to anyone who hasn't answered.

---

## Checking in during the pilot

For a quick read of the numbers straight from the production database (no
PostHog needed), export the production values and run the report:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<production secret key> \
npm run pilot:report
```

It prints counts only: signups (and pilot invite codes), onboarding and interview
completion, discovery runs and yields, matches with a usable email, deals by
status, and the success signals below. It never prints names, visa status,
or message text. Don't paste the secret key into a file in the repo;
exporting it for the one command is enough. Mailto clicks and repeat visits
are only in PostHog.

### API usage (only you can see this)

Every Anthropic and Tavily call is recorded in the `api_usage` table,
attributed to the feature (discovery, interview, draft), the athlete, and the
discovery run. Athletes can't see it anywhere. With the same exported
production values as above:

```bash
npm run usage:report                 # last 7 days
npm run usage:report -- --days 30
```

It shows tokens and Tavily credits overall, by feature, per discovery run,
and for the heaviest athletes (shortened ids). As measured locally, one
discovery run is roughly 24 Tavily credits and ~90k input / ~5k output Claude
tokens. Check your Tavily plan's monthly credits against that before the
pilot. Dollar costs aren't computed (prices change; spend metering is on the
deferred list).

## What we're measuring

The pilot succeeds if athletes get actionable matches, actually reach out,
and would come back on their own. All of the following except the last come
from PostHog events (server-side, athlete uuid as the distinct id):

| Signal | How to compute it in PostHog |
| --- | --- |
| **Matches with usable emails per run** | Trend of `discovery_run_completed`, property `matches_with_email` (sum or average per event). Compare with `matches_created` to see how many matches are actionable. |
| **Handoffs per match** | `mailto_clicked` (filter `kind = outreach`; break down by `method`: `gmail`, `copy`, `mailto`) ÷ total `matches_created` across `discovery_run_completed`. Also a funnel: `discovery_run_completed` → `outreach_draft_generated` → `mailto_clicked`. |
| **Replies pasted per sent deal** | `reply_pasted` ÷ `deal_status_changed` where `to = sent`. Low is not necessarily bad: pasting is optional, and many athletes will handle replies themselves. |
| **Would they use it unprompted** | Survey question "Would you open it on your own, without us nudging you?", plus PostHog retention: athletes with any event in week 2+ after their first `interview_completed`. |

Also worth a glance: `match_dismissed` (bad matches), `follow_up_draft_generated`
(no replies after 5 days), and `deal_status_changed` with `to = agreed` (the
actual outcome).
