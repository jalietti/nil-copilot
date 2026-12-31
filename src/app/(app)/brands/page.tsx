import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { DiscoveryControls } from './discovery-controls'
import { DiscoveryStatus } from './discovery-status'
import { MatchRowSkeleton } from './match-card'
import { MatchList } from './match-list'
import { ScoutingReport } from './scouting-report'
import { TuneDrawer } from './tune-drawer'
import { dailyWindowStart, evaluateDiscoveryGuard, isRunInFlight } from '@/lib/discovery-guard'
import { Notice, cardClass } from '@/components/ui'
import { displayFitReason } from '@/lib/fit-reason'
import { interestFit, normalizeTag } from '@/lib/interest-fit'
import { nextMatchId, resolveMatchId } from '@/lib/match-selection'
import { ReportNavigation } from './report-navigation'
import type { Brand, BrandMatch } from '@/lib/supabase/types'
import type { MatchRowData } from './match-list'

const NEW_PILL_MS = 3 * 24 * 60 * 60 * 1000

export default async function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<{ match?: string | string[]; search?: string | string[] }>
}) {
  const { match: matchParam, search: searchParam } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: interview }, { data: matches }, { data: latestRun }] = await Promise.all([
    supabase
      .from('interviews')
      .select('id, category_tags, values, target_industries, values_customized, raw_answers')
      .eq('athlete_id', user.id)
      .maybeSingle(),
    supabase
      .from('brand_matches')
      .select('*, brands(*)')
      .eq('athlete_id', user.id)
      .neq('status', 'dismissed')
      .order('created_at', { ascending: false }),
    supabase
      .from('discovery_runs')
      .select('status, brands_found, matches_created, created_at, finished_at, kind, focus')
      .eq('athlete_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  if (!interview) redirect('/onboarding')

  const now = new Date()
  const matchList = (matches ?? []) as (BrandMatch & { brands: Brand })[]
  const inFlight = latestRun ? isRunInFlight(latestRun, now) : false
  let canRetry = true
  if (latestRun?.status === 'failed') {
    const { data: recentRuns } = await supabase
      .from('discovery_runs')
      .select('id, status, created_at, kind')
      .eq('athlete_id', user.id)
      .gte('created_at', dailyWindowStart(now))
    canRetry = evaluateDiscoveryGuard(recentRuns ?? [], now, latestRun.kind).allowed
  }
  const newMatchesCount = latestRun
    ? matchList.filter((m) => new Date(m.created_at).getTime() >= new Date(latestRun.created_at).getTime())
        .length
    : 0
  const whatMatters = (
    (interview.raw_answers as { what_matters?: string } | null)?.what_matters ?? ''
  ).trim()
  const interests = [...(interview.values ?? []), ...(interview.target_industries ?? [])]
  const seenTags = new Set<string>()
  const scoutingFor = interests
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = normalizeTag(tag)
      if (!key || seenTags.has(key)) return false
      seenTags.add(key)
      return true
    })
    .slice(0, 3)

  // ?match= must name one of this athlete's loaded matches; anything else is
  // ignored. On phones no valid param means the list; from lg up the report
  // beside the list defaults to the first (newest) match.
  const matchIds = matchList.map((m) => m.id)
  const requestedId = resolveMatchId(matchParam, matchIds)
  const selected = matchList.find((m) => m.id === requestedId) ?? matchList[0]
  const reportOnly = requestedId !== null

  const fitsFor = (m: BrandMatch & { brands: Brand }) =>
    interestFit(interests, { categories: m.brands.categories })

  const rows: MatchRowData[] = matchList.map((m, index) => {
    const fits = fitsFor(m)
    return {
      id: m.id,
      rank: index + 1,
      name: m.brands.name,
      logoPath: m.brands.logo_path,
      description: m.brands.description,
      isNew:
        m.status === 'suggested' && now.getTime() - new Date(m.created_at).getTime() < NEW_PILL_MS,
      selected: m.id === selected?.id,
      fitCount: fits.filter((f) => f.fits).length,
      interestTotal: fits.length,
      hasEmail: Boolean(m.contact_email ?? m.brands.contact_email),
    }
  })

  return (
    <div className="flex flex-col gap-6">
      <ReportNavigation matchId={selected?.id ?? null} reportOnly={reportOnly} />
      <div className={`${reportOnly ? 'hidden xl:flex' : 'flex'} flex-col gap-6`}>
        <header>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
            <div className="flex max-w-2xl flex-col gap-3">
              <h1 className="display text-[64px] md:text-[96px]">Brand matches</h1>
              <p className="body-serif text-[19px] leading-snug text-muted md:text-[21px]">
                Researched live for you. Never pulled from a fixed list.
              </p>
            </div>
            <div className="flex w-full gap-2.5 md:w-auto md:items-center">
              <TuneDrawer
                values={interview.values}
                industries={interview.target_industries}
                fromInterview={!interview.values_customized}
                whatMatters={whatMatters}
                focusDisabled={inFlight}
              />
              <DiscoveryControls
                inFlight={inFlight}
                hasMatches={matchList.length > 0}
                className="flex-1 md:flex-none"
              />
            </div>
          </div>
          <p className="mt-7 border-t border-ink pt-3.5 text-[13px] text-muted md:text-sm">
            {scoutingFor ? (
              <>
                Scouting for{' '}
                {scoutingFor.map((tag, i) => (
                  <span key={tag}>
                    {i > 0 && (i === scoutingFor.length - 1 ? ' and ' : ', ')}
                    <strong className="font-semibold text-ink">{tag}</strong>
                  </span>
                ))}
              </>
            ) : (
              'Scouting from your interview'
            )}
            {matchList.length > 0 && (
              <>
                {' · '}
                <span className="tabular-nums">{matchList.length}</span> match
                {matchList.length === 1 ? '' : 'es'}, newest first
              </>
            )}
          </p>
        </header>

        {/* DiscoveryControls portals its start-run error here, below the header. */}
        <div id="discovery-error-slot" />

        {/* Set when onboarding couldn't start the first search. A search that
            did get a row reports on itself in DiscoveryStatus. */}
        {searchParam === 'not-started' && !latestRun && (
          <Notice tone="error">
            Your first search didn&apos;t start. Your answers are saved. Tap Find brands to run it
            again.
          </Notice>
        )}

        <DiscoveryStatus
          latestRun={latestRun}
          inFlight={inFlight}
          newMatchesCount={newMatchesCount}
          canRetry={canRetry}
          now={now}
        />
      </div>

      {matchList.length === 0 && !inFlight ? (
        <div className={`flex flex-col gap-2 p-6 ${cardClass}`}>
          <p className="text-[15px] text-muted">
            Your copilot is ready. Hit Find brands and it researches the live web for brands
            that fit you. It takes a few minutes, and you can leave while it works.
          </p>
        </div>
      ) : (
        <div className="xl:grid xl:grid-cols-[minmax(260px,380px)_minmax(0,1fr)] xl:items-start xl:gap-10">
          <div
            id="match-list"
            tabIndex={-1}
            className={`outline-none ${reportOnly ? 'hidden xl:block' : ''}`}
          >
            <MatchList rows={rows}>
              {inFlight && (
                <>
                  <MatchRowSkeleton />
                  <MatchRowSkeleton />
                </>
              )}
            </MatchList>
          </div>
          {selected && (
            <div className={reportOnly ? 'max-xl:-mt-7' : 'hidden xl:block'}>
              <ScoutingReport
                key={selected.id}
                match={selected}
                brand={selected.brands}
                rank={matchList.indexOf(selected) + 1}
                total={matchList.length}
                fitReason={displayFitReason(
                  selected.fit_reason,
                  selected.brands,
                  interview.category_tags,
                )}
                fits={fitsFor(selected)}
                nextMatchId={nextMatchId(matchIds, selected.id)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
