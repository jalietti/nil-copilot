# Decisions log

One line each: date, decision, why. Architecture-level decisions also get an ADR in `docs/adr/`.

- 2026-11-26: Visual direction is editorial sports magazine (type, hairlines and whitespace instead of boxed cards) with brand matches presented as scouting reports. Why: the boxed SaaS layout read as generic; the scouting report ties the UI to the athlete domain.
- 2026-11-26: The app is mobile-first-class, not desktop-only, with the same premium feel on phones. Why: athletes live on their phones, `mailto:` hands off best there, and it keeps paid plans viable later.
- 2026-11-26: Brand logos are fetched during discovery and stored on `brands`, not loaded from a third-party favicon service at render time. Why: more reliable, better quality, and no brand domains leak to another service on every page view.
- 2026-11-26: Quality bar is "solid" (tests for logic, planned multi-file changes, review before commit). Why: public portfolio repo with real pilot users; production-level ceremony would slow the redesign.
- 2026-11-26: Logo source is the brand's own site icon (apple-touch-icon or a large icon link), fetched once by the discovery job with SSRF guards; no logo vendor. Why: no new vendor, key or cost, and brand domains aren't sent to a third party.
- 2026-11-26: Logos are copied into a public Supabase Storage bucket (SVG rejected, size capped) and `brands` stores the path; never hotlinked. Why: athletes' browsers never contact brand sites, and the CSP only gains the Supabase storage origin instead of any https image.
- 2026-11-26: Vercel Preview deployments use the dev Supabase project (URL, anon key, service role), never prod. Why: previews returned 500s with no Supabase config, and a preview must never touch real athletes' data.
- 2026-11-30: Each Vercel environment gets its own Anthropic API key with its own spend limit (Production, Preview, local `.env.local`); never shared. Why: the production key went invalid and silently broke every draft; separate keys let one be revoked or capped without touching the others.
- 2026-11-30: `reportError` reports a rejected Anthropic key to Sentry as `fatal`, tagged `failure:provider_auth` (one issue per outage), and falls back to the console when Sentry is off. Why: the invalid key hid behind a friendly "try again" message; it needs a page, not a handled-error entry. Covers drafts and interviews; discovery (Inngest `onFailure`) reports separately and is not flagged yet.
