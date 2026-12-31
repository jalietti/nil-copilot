-- What a search concluded about each thing this athlete is looking for in a
-- brand: it fits, it goes against it, or the homepage doesn't say, with the
-- words from the page that show it. The report used to compare the athlete's
-- words with the brand's category tags, so it said "Not mentioned" about
-- things the brand's page plainly said.
-- Who can see it: own-rows. It repeats what the athlete is looking for, so it
-- belongs on their match and never on brands, which everyone can read.
-- brand_matches' existing policies and select grant cover it; with no update
-- grant, athletes can't change it.
-- Null: never judged (matches from before this, and from already-saved brands).

alter table public.brand_matches
  add column fit_verdicts jsonb
  check (fit_verdicts is null or jsonb_typeof(fit_verdicts) = 'array');
