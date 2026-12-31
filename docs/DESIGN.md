# Design

How the app should look, behave and sound, and how to choose when two good things
conflict. Read it before changing a screen. The exact values live in
[`globals.css`](../src/app/globals.css) and the shared pieces in
[`ui.tsx`](../src/components/ui.tsx); if this page and the code disagree, fix one of them.

## The feel

A sports magazine crossed with a scouting report: big condensed headlines, thin lines and
white space instead of boxes, and each brand presented as a report on whether it fits.
Phones come first, because that's where people open the app and send their email.

## Principles, in order

1. **Obvious beats striking.** When a screen can't be both, a first-time user on a phone
   must know what to do. The magazine look serves that, never the other way round.
2. **One main action at a time.** Each screen has one red button. When the next step
   changes, the red button changes with it. Everything else is quieter.
3. **Lead with the way back in.** Some steps happen outside the app, like sending the email.
   We can't see those, so the page people come back to leads with the button that confirms
   it ("Email sent"). Ask only once they've started the step.
4. **Never say something happened before it did.** A draft is "Send outreach", not
   "Outreach sent". A button does everything its label promises.
5. **Show a step when it's useful.** The box for a brand's reply appears after the first
   email is sent, not before.

## Voice: a coach

Short, confident, on their side, and always pointing at the next move. "You" is the person;
they make the calls and send every email.

When something goes wrong, say **what happened, what's safe, and the next move**, in that
order. Don't cheer over a problem, blame the person, or use our internal words ("run",
"discovery", "enqueue").

| Instead of | Write |
| --- | --- |
| You've used your 3 runs for today — try again tomorrow. | That's your 3 searches for today. Pick your best match and send that email. |
| Could not start discovery — try again | That search didn't start. Your answers are saved. Give it a minute, then run it again. |

Only point to a next move the person can make: don't suggest picking a match to someone who
has none.

Visa, legal and privacy text is the exception: plain and careful, no coaching.

## Look

- **Red means "act here".** Bronco Red is for the main action and what needs attention now.
- **Errors are terracotta with an icon**, never red, so they can't be mistaken for a button.
- **Type:** Barlow Condensed for headlines, Inter for controls and labels, Newsreader for
  anything that runs to sentences, Instrument Serif italic for short headings only.
- **Logo:** a tilted rookie card with the R cut out, beside the name in the headline font. It takes
  the text color; it's red only as the tab icon. The shape is in
  [`logo-mark.ts`](../src/lib/logo-mark.ts), and `scripts/brand-images.mjs` redraws the tab icon
  and link preview from it.
- **Raised cards are rare:** the next move, a brand's report and the draft being sent.
- **Motion marks real moments** (an email sent, a deal agreed) or work in progress, never decoration.
- **School:** the colors and one "Made by a Bronco" line. No university logos or marks.

## Always

- Two places to go: Home and Brands. The account lives in the avatar menu.
- Works in light and dark, and by keyboard and screen reader (WCAG 2.2 AA).
- Tap targets are at least 44px, and nothing moves under a finger: a double tap must never
  confirm something the person didn't mean.
- The visa step stays early and easy to find.
