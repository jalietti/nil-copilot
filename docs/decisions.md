# Decisions log

One line each: date, decision, why. Architecture-level decisions also get an ADR in `docs/adr/`.

- 2026-11-26: Visual direction is editorial sports magazine (type, hairlines and whitespace instead of boxed cards) with brand matches presented as scouting reports. Why: the boxed SaaS layout read as generic; the scouting report ties the UI to the athlete domain.
- 2026-11-26: The app is mobile-first-class, not desktop-only, with the same premium feel on phones. Why: athletes live on their phones, `mailto:` hands off best there, and it keeps paid plans viable later.
- 2026-11-26: Brand logos are fetched during discovery and stored on `brands`, not loaded from a third-party favicon service at render time. Why: more reliable, better quality, and no brand domains leak to another service on every page view.
- 2026-11-26: Quality bar is "solid" (tests for logic, planned multi-file changes, review before commit). Why: public portfolio repo with real pilot users; production-level ceremony would slow the redesign.
