# 5. Outreach hands off through Gmail compose, copy, or `mailto:`

**Status:** Accepted · **Date:** 2026-12-01 · Amends [ADR 1](0001-athlete-sends-outreach-via-mailto.md)

## Context

ADR 1 made the athlete the sender of all outreach, with `mailto:` as the
handoff. Most athletes use Gmail in a browser. On a laptop, `mailto:` opens a
desktop mail app they never set up (or nothing at all), so the main button
on the draft screen often leads nowhere.

## Decision

Keep ADR 1's rule unchanged: the athlete is always the sender, and the app
never sends outreach, never uses OAuth, and never reads an inbox. Change only
how the draft reaches the athlete's own email:

1. **Desktop: Open in Gmail** (primary): a plain link to Gmail's web compose
   window (`mail.google.com/mail/?view=cm&to=…&su=…&body=…`), filled in. No
   Google API or OAuth. It is just a URL the athlete opens in their own
   signed-in Gmail. `mailto:` stays as a text link for people with a mail app.
2. **Phones: Open in my email** (`mailto:`, primary). On a phone it opens the
   Gmail or Mail app already filled in, while Gmail's web compose link tends to
   land in the mobile site or app with the fields empty. Gmail stays as a small
   text link, because the split is by screen width (below 768px), not device:
   a narrow or zoomed desktop window gets the phone layout.
3. **Copy** (secondary, both): copies the body, with copy icons for the address
   and subject. This covers Outlook, school email and every other provider.

## Consequences

- The transmission step is still the athlete's own click on send, in their own
  client, so the legal positioning in ADR 1 holds.
- Gmail compose opens the athlete's default Google account; anyone signed in to
  several accounts may need to switch before sending.
- `mailto_clicked` keeps its name so pilot funnels keep working, and gains a
  `method` property (`gmail` | `copy` | `mailto`). Because the primary button
  differs by width, gmail vs mailto partly reflects desktop vs phone usage.
