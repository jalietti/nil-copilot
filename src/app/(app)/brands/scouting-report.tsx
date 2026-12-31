import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  ExternalIcon,
} from "@/components/icons";
import { BrandMark, sheetClass } from "@/components/ui";
import type { InterestFit } from "@/lib/interest-fit";
import type { Brand, BrandMatch } from "@/lib/supabase/types";
import { safeSources } from "@/lib/source-links";
import { AddEmailForm, AddEmailProvider } from "./add-email";
import { MatchActions } from "./match-card";

const pad = (n: number) => String(n).padStart(2, "0");
const humanize = (slug: string) => {
  const text = slug.replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// `rule` picks the top rule: the ink rule marks the first row of the grid.
function Section({
  title,
  rule = "soft",
  children,
}: {
  title: string;
  rule?: "ink" | "ink-lg" | "soft";
  children: ReactNode;
}) {
  const ruleClass = {
    ink: "border-ink",
    "ink-lg": "border-line-soft xl:border-ink",
    soft: "border-line-soft",
  }[rule];
  return (
    <section className={`border-t pt-3.5 ${ruleClass}`}>
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

// One match as a scouting report. Server-rendered; the footer is the only
// client piece (it runs the existing dismiss / draft / add-email actions).
export function ScoutingReport({
  match,
  brand,
  rank,
  total,
  fitReason,
  fits,
  nextMatchId,
}: {
  match: Omit<BrandMatch, "fit_reason">;
  brand: Brand;
  rank: number;
  total: number;
  fitReason: string | null;
  fits: InterestFit[];
  nextMatchId: string | null;
}) {
  const contactEmail = match.contact_email ?? brand.contact_email;
  const canOpenDeal =
    match.status === "drafting" || match.status === "contacted";
  const sources = safeSources(brand.source_urls);
  const categories = brand.categories.slice(0, 3).map(humanize);
  const found = new Date(match.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const emailNote = match.contact_email
    ? "Added by you"
    : brand.contact_email && brand.contact_checked_at
      ? "Found on their website"
      : null;

  return (
    <AddEmailProvider>
      <article
        aria-labelledby="report-title"
        className={`-mx-5 overflow-hidden sm:-mx-8 xl:mx-0 ${sheetClass} max-xl:rounded-none max-xl:shadow-none`}
      >
        <h1 className="sr-only xl:hidden">Scouting report for {brand.name}</h1>
        <header className="bg-band px-5 pt-5 pb-8 text-band-ink sm:px-8 xl:px-9 xl:pt-7 xl:pb-9">
          <div className="flex items-center justify-between gap-3 xl:items-baseline">
            <Link
              href="/brands"
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-band-ink hover:text-band-accent xl:hidden"
            >
              <ArrowLeftIcon size={18} />
              Matches
            </Link>
            <span className="serif hidden text-xl xl:inline">
              Scouting report
            </span>
            <span className="text-xs text-band-muted tabular-nums xl:text-[13px]">
              Match {pad(rank)} of {pad(total)}
              <span className="hidden xl:inline"> · found {found}</span>
            </span>
          </div>
          <p className="serif mt-6 text-xl xl:hidden">Scouting report</p>
          <div className="mt-4 flex flex-col gap-4 xl:mt-6 xl:flex-row xl:items-center xl:gap-5">
            <BrandMark name={brand.name} size="xl" logoPath={brand.logo_path} />
            <div className="min-w-0">
              <h2
                id="report-title"
                tabIndex={-1}
                className="display outline-none text-[56px] break-words text-white xl:text-[72px]"
              >
                {brand.name}
              </h2>
              <p className="mt-2.5 text-[13px] text-band-muted xl:text-sm">
                <a
                  href={`https://${brand.domain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 text-band-muted underline decoration-band-muted/50 underline-offset-4 hover:text-band-ink"
                >
                  {brand.domain}
                  <ExternalIcon size={13} className="shrink-0" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
                {categories.map((c) => ` · ${c}`).join("")}
              </p>
            </div>
          </div>
        </header>

        {fitReason && (
          <div className="px-5 pt-7 sm:px-8 xl:px-9 xl:pt-8">
            <p className="text-xs text-subtle xl:text-[13px]">The read</p>
            {/* body-serif, not the display italic: this is several sentences of
                generated prose. */}
            <p className="body-serif mt-2 max-w-[38ch] text-[22px] leading-[1.4] text-pretty text-ink xl:text-[25px]">
              {fitReason}
            </p>
          </div>
        )}

        <div className="grid gap-x-10 gap-y-7 px-5 pt-8 sm:px-8 xl:grid-cols-2 xl:px-9">
          <Section title="Fit with your interests" rule="ink">
            {fits.some((f) => f.fits) ? (
              <ul className="m-0 mt-1.5 list-none p-0">
                {fits.map(({ interest, fits: fit }) => (
                  <li
                    key={interest}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-line-soft py-2 text-[15px] last:border-b-0"
                  >
                    <span className={fit ? "text-ink" : "text-subtle"}>
                      {interest}
                    </span>
                    {fit ? (
                      <span className="flex shrink-0 items-center gap-1.5 font-semibold text-agreed">
                        <CheckIcon size={16} strokeWidth={3} />
                        Fits
                      </span>
                    ) : (
                      <span className="ml-auto shrink-0 text-subtle">
                        Not mentioned
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2.5 text-[15px] text-muted">
                {fits.length === 0
                  ? "Add interests in Tune search to see how this brand fits."
                  : categories.length > 0
                    ? `Works in ${categories.join(", ").toLowerCase()}.`
                    : "No overlap with your interests yet."}
              </p>
            )}
          </Section>

          <Section title="What they make" rule="ink-lg">
            <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
              {brand.description ?? "No description found yet."}
            </p>
          </Section>

          <Section title="Who to email">
            {contactEmail ? (
              <>
                <p className="mt-2.5 text-[17px] break-all text-ink tabular-nums">
                  {contactEmail}
                </p>
                {emailNote && (
                  <p className="mt-1 text-[13px] text-subtle">{emailNote}</p>
                )}
              </>
            ) : (
              <p className="mt-2.5 flex items-start gap-1.5 text-[14px] leading-snug text-warn">
                <AlertIcon size={16} className="mt-0.5 shrink-0" />
                <span>
                  No contact email found yet. Check their site footer or
                  Instagram bio, then add it.
                </span>
              </p>
            )}
            {!contactEmail && (
              <AddEmailForm matchId={match.id} brandDomain={brand.domain} />
            )}
          </Section>

          {sources.length > 0 && (
            <Section
              title={`Scouted from ${sources.length} page${sources.length === 1 ? "" : "s"}`}
            >
              <ul className="m-0 mt-1 flex list-none flex-col p-0">
                {sources.map(({ href, label }) => (
                  <li key={href}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 max-w-full items-center gap-1.5 text-[14px] text-muted underline decoration-line underline-offset-[5px] hover:text-accent-text hover:decoration-accent-text"
                    >
                      <span className="truncate">{label}</span>
                      <ExternalIcon size={14} className="shrink-0" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        {match.search_focus && (
          <p className="mt-6 px-5 text-[13px] text-subtle sm:px-8 md:hidden">
            Found by your search for{" "}
            <em className="serif text-base text-ink">{match.search_focus}</em>
          </p>
        )}

        <div className="mt-9 md:mt-9">
          <MatchActions
            matchId={match.id}
            hasContactEmail={Boolean(contactEmail)}
            canOpenDeal={canOpenDeal}
            searchFocus={match.search_focus}
            nextMatchId={nextMatchId}
          />
        </div>
        <div aria-hidden="true" className="h-36 md:hidden" />
      </article>
    </AddEmailProvider>
  );
}
