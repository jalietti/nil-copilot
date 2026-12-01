# Decisions log

One line each: date, decision, why. Architecture-level decisions also get an ADR in `docs/adr/`.

- 2026-11-26: Visual direction is editorial sports magazine (type, hairlines and whitespace instead of boxed cards) with brand matches presented as scouting reports. Why: the boxed SaaS layout read as generic; the scouting report ties the UI to the athlete domain.
- 2026-11-26: The app is mobile-first-class, not desktop-only, with the same premium feel on phones. Why: athletes live on their phones, `mailto:` hands off best there, and it keeps paid plans viable later.
- 2026-11-26: Brand logos are fetched during discovery and stored on `brands`, not loaded from a third-party favicon service at render time. Why: more reliable, better quality, and no brand domains leak to another service on every page view.
- 2026-11-26: Quality bar is "solid" (tests for logic, planned multi-file changes, review before commit). Why: public portfolio repo with real pilot users; production-level ceremony would slow the redesign.
- 2026-11-26: Logo source is the brand's own site icon (apple-touch-icon or a large icon link), fetched once by the discovery job with SSRF guards; no logo vendor. Why: no new vendor, key or cost, and brand domains aren't sent to a third party.
- 2026-11-26: Logos are copied into a public Supabase Storage bucket (SVG rejected, size capped) and `brands` stores the path; never hotlinked. Why: athletes' browsers never contact brand sites, and the CSP only gains the Supabase storage origin instead of any https image.
- 2026-11-26: Vercel Preview deployments use the dev Supabase project (URL, anon key, service role), never prod. Why: previews returned 500s with no Supabase config, and a preview must never touch real athletes' data.
- 2026-11-30: Instrument Serif italic is only for headings, labels and one-line taglines; anything that runs to sentences (the read, brand replies, page subtitles) uses Newsreader upright via `body-serif`. Why: the display italic was hard to read in long text, and Inter there felt too plain for the editorial direction.
- 2026-12-01: On desktop the draft screen's main action is "Open in Gmail" (prefilled web compose link), with Copy second and `mailto:` as a text link; on phones `mailto:` stays the main action, with Copy second (ADR 5). Why: most athletes use Gmail in Chrome on desktop, where mailto opens a mail app they never set up, while on phones mailto opens the Gmail app filled in and the web compose link is unreliable. The athlete still presses send.
