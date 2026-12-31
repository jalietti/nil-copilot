import { resolveMx } from 'node:dns/promises'
import { inngest } from '../client'
import { withUsageContext } from '@/lib/usage'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  tavilySearch,
  tavilyExtract,
  tavilyExtractContactPages,
  tavilyExtractWithWww,
} from '@/lib/tavily'
import {
  pageLinkDomains,
  pickBrandDomain,
  planBrandCandidates,
  readablePageText,
  sourcePageUrls,
  discoveryTags,
  tagsForRun,
  type BrandCandidate,
} from '@/lib/discovery'
import {
  DISCOVERY_LIMITS,
  FOCUSED_LIMITS,
  brandLookupQuery,
  brandSearchQuery,
  focusSearchQuery,
  evaluateCandidate,
  extractBrandMentions,
} from '@/lib/discovery-research'
import {
  contactPageLinks,
  extractEmails,
  findContactEmail,
  needsContactLookup,
  type ContactLookupDeps,
} from '@/lib/contact-email'
import { fetchSitePages, resolveMainSite } from '@/lib/brand-site'
import { isRegionalSite, mainSiteDomain } from '@/lib/domains'
import { sharedCategoriesReason } from '@/lib/fit-reason'
import { track } from '@/lib/analytics'
import { checkBrandLogo, supabaseLogoStore } from '@/lib/brand-logo-store'
import * as Sentry from '@sentry/nextjs'

const {
  SEARCH_TAGS_PER_RUN,
  NEW_CANDIDATES_PER_TAG,
  SOURCE_PAGES_PER_TAG,
  SOURCE_PAGE_CHARS,
  LOOKUPS_PER_TAG,
} = DISCOVERY_LIMITS
// Cached brands without an email whose contact pages are re-checked per run.
const CACHED_CONTACT_RECHECKS_PER_RUN = 3
// Cached brands whose logo is fetched per run, before live research. Capped so
// a backlog of unchecked brands (e.g. right after 0017 ships) can't delay new
// matches by minutes; the rest are picked up on later runs.
const CACHED_LOGO_CHECKS_PER_RUN = 3

const contactDeps: ContactLookupDeps = {
  fetchContactPages: tavilyExtractContactPages,
  fetchSitePages: (domain, linkedPages) => fetchSitePages(domain, linkedPages),
  resolveMx,
}

// Live brand discovery: search the web for brands matching the athlete's real
// interests, evaluate fit with Claude, and grow the shared cache. Runs as an
// Inngest function because a full run (searches + page reads + evals) far
// exceeds a serverless request window. Every external call is a retryable step.
export const discoverBrands = inngest.createFunction(
  {
    id: 'discover-brands',
    retries: 2,
    triggers: [{ event: 'app/discover-brands.requested' }],
    // After all retries are exhausted: record the failure on the run (so the
    // athlete isn't left looking at "Researching…") and report it.
    onFailure: async ({ event, error }) => {
      const { runId } = event.data.event.data as { runId: string }
      await createAdminClient()
        .from('discovery_runs')
        .update({ status: 'failed', error: 'Job failed', finished_at: new Date().toISOString() })
        .eq('id', runId)
      Sentry.captureException(error, { tags: { inngest_function: 'discover-brands' } })
      await Sentry.flush(2000)
    },
  },
  async ({ event, step }) => {
    const { athleteId, runId } = event.data as { athleteId: string; runId: string }
    const supabase = createAdminClient()
    const logoStore = supabaseLogoStore(supabase)

    // Every Anthropic/Tavily call is recorded against this athlete and run
    // (owner-only api_usage). The context is set inside each step: Inngest
    // runs step callbacks outside the handler's async context. Memoized steps
    // don't re-run on replay, so nothing is counted twice.
    const usage = { source: 'discovery', athleteId, discoveryRunId: runId } as const
    const run = <T>(id: string, fn: () => Promise<T>) =>
      step.run(id, () => withUsageContext(usage, fn))

    // Each brand's logo is looked for once ever, in its own step: a plain
    // guarded fetch of the brand's own site (no Tavily or Anthropic, so
    // nothing for api_usage). checkBrandLogo never throws, so a logo can't
    // fail or retry the run. A failure on our side leaves the brand unchecked
    // for a later run; after one, this run skips the rest, so an outage costs
    // one brand's fetch per run instead of every brand's. (The step's memoized
    // outcome makes the skip replay the same way.)
    const logoChecked = new Set<string>()
    let logosPaused = false
    const checkLogo = async (brand: { id: string; domain: string; logo_checked_at: string | null }) => {
      if (logosPaused || brand.logo_checked_at || logoChecked.has(brand.domain)) return
      logoChecked.add(brand.domain)
      const outcome = await step.run(`logo-${brand.domain}`, () => checkBrandLogo(brand, { store: logoStore }))
      if (outcome.failed) logosPaused = true
    }

    const interview = await run('load-interview', async () => {
      await supabase
        .from('discovery_runs')
        .update({ status: 'running', started_at: new Date().toISOString() })
        .eq('id', runId)
      // Inngest stores what a step returns, so load only what the search uses.
      const { data } = await supabase
        .from('interviews')
        .select('interests, category_tags, values, target_industries')
        .eq('athlete_id', athleteId)
        .maybeSingle()
      if (!data) throw new Error(`No interview found for athlete ${athleteId}`)
      const { data: thisRun } = await supabase
        .from('discovery_runs')
        .select('kind, focus')
        .eq('id', runId)
        .single()
      // Only regular runs advance the tag rotation.
      const { count } = await supabase
        .from('discovery_runs')
        .select('id', { count: 'exact', head: true })
        .eq('athlete_id', athleteId)
        .eq('kind', 'regular')
        .eq('status', 'completed')
      return {
        ...data,
        priorRuns: count ?? 0,
        kind: thisRun?.kind ?? 'regular',
        focus: thisRun?.focus ?? null,
      }
    })
    const focus = interview.kind === 'focused' ? interview.focus : null

    // 1. Cache first: match existing verified brands by category overlap
    // (regular runs only — a focused search is about a new direction).
    const cached = await run('match-from-cache', async () => {
      if (focus) return []
      const { data: cached } = await supabase
        .from('brands')
        .select('id, domain, name, categories, contact_email, contact_checked_at, logo_checked_at')
        .overlaps('categories', interview.category_tags)
        .not('verified_at', 'is', null)
        .limit(20)
      if (!cached || cached.length === 0) return []
      const { error } = await supabase.from('brand_matches').upsert(
        cached.map((b) => ({
          athlete_id: athleteId,
          brand_id: b.id,
          fit_reason: sharedCategoriesReason(b, interview.category_tags) ?? '',
        })),
        { onConflict: 'athlete_id,brand_id', ignoreDuplicates: true },
      )
      if (error) throw new Error(error.message)
      return cached
    })
    const cachedMatchIds = cached.map((b) => b.id)

    // Cached matches with no email are unactionable; look again, but not for
    // brands whose pages were checked recently.
    const due = cached
      .filter((b) => needsContactLookup(b, new Date()))
      .slice(0, CACHED_CONTACT_RECHECKS_PER_RUN)
    for (const brand of due) {
      await run(`recheck-contact-${brand.domain}`, async () => {
        // The homepage's own emails and the contact pages it links to.
        const home = (await tavilyExtractWithWww([`https://${brand.domain}`]))[0]?.raw_content ?? ''
        const { email } = await findContactEmail(
          brand.domain,
          extractEmails(home),
          contactDeps,
          contactPageLinks(home, brand.domain),
        )
        await supabase
          .from('brands')
          .update({ contact_email: email, contact_checked_at: new Date().toISOString() })
          .eq('id', brand.id)
      })
    }

    const logosDue = cached.filter((b) => !b.logo_checked_at).slice(0, CACHED_LOGO_CHECKS_PER_RUN)
    for (const brand of logosDue) await checkLogo(brand)

    // 2. Live research: the athlete's focused search, or this run's share of
    // their industries + interest tags. A focused search goes deeper.
    const topics = focus
      ? [{ id: 'focus', tag: focus, query: focusSearchQuery(focus) }]
      : tagsForRun(
          discoveryTags(interview.target_industries, interview.category_tags),
          interview.priorRuns,
          SEARCH_TAGS_PER_RUN,
        ).map((tag) => ({ id: tag, tag, query: brandSearchQuery(tag) }))
    const limits = focus
      ? {
          candidates: FOCUSED_LIMITS.NEW_CANDIDATES,
          sourcePages: FOCUSED_LIMITS.SOURCE_PAGES,
          lookups: FOCUSED_LIMITS.LOOKUPS,
        }
      : { candidates: NEW_CANDIDATES_PER_TAG, sourcePages: SOURCE_PAGES_PER_TAG, lookups: LOOKUPS_PER_TAG }
    const athlete = {
      interests: interview.interests,
      values: interview.values,
      industries: interview.target_industries,
    }
    let brandsFound = 0
    const matchedBrandIds = [...cachedMatchIds]

    for (const { id, tag, query } of topics) {
      const results = await run(`search-${id}`, () => tavilySearch(query))

      // Read the top pages and have Claude list the brands they mention —
      // the result domains themselves are mostly media, not brands.
      const sources = await run(`sources-${id}`, async () => {
        const urls = sourcePageUrls(results, limits.sourcePages)
        const pages = urls.length > 0 ? await tavilyExtract(urls) : []
        return pages.map((page) => ({
          url: page.url,
          text: readablePageText(page.raw_content, SOURCE_PAGE_CHARS),
          linkDomains: pageLinkDomains(page.raw_content),
        }))
      })
      if (sources.length === 0) continue

      const mentions = await run(`mentions-${id}`, () =>
        extractBrandMentions(sources, athlete, tag),
      )

      const plan = await run(`plan-${id}`, async () => {
        const { data: known } = await supabase.from('brands').select('domain')
        return planBrandCandidates(mentions, {
          pageDomains: sources.flatMap((source) => source.linkDomains),
          knownDomains: (known ?? []).map((b) => b.domain),
          limit: limits.candidates,
          maxLookups: limits.lookups,
        })
      })

      // Brands without a link in the page: one search each, accepted only if
      // a result's domain plausibly matches the brand name and it isn't
      // already cached. Stops as soon as the tag has enough candidates.
      const candidates: BrandCandidate[] = plan.resolved.slice(0, limits.candidates)
      for (const name of plan.needsLookup) {
        if (candidates.length >= limits.candidates) break
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        const domain = await run(`lookup-${id}-${slug}`, async () => {
          const found = pickBrandDomain(
            name,
            await tavilySearch(brandLookupQuery(name), { maxResults: 5 }),
          )
          if (!found) return null
          const { data: known } = await supabase
            .from('brands')
            .select('id')
            .in('domain', [found, mainSiteDomain(found)])
            .limit(1)
            .maybeSingle()
          return known ? null : found
        })
        if (!domain || candidates.some((c) => c.domain === domain)) continue
        candidates.push({ name, domain, url: `https://${domain}` })
      }

      const checkedDomains = new Set<string>()
      for (const found of candidates) {
        // A country site stands in for the brand only if no main site exists.
        const domain = isRegionalSite(found.domain)
          ? await run(`main-site-${found.domain}`, async () => {
              const main = await resolveMainSite(found.domain)
              if (main === found.domain) return main
              const { data: known } = await supabase.from('brands').select('id').eq('domain', main).maybeSingle()
              return known ? null : main
            })
          : found.domain
        if (!domain || checkedDomains.has(domain)) continue
        checkedDomains.add(domain)
        const candidate: BrandCandidate = { name: found.name, domain, url: `https://${domain}` }

        const evaluated = await run(`evaluate-${candidate.domain}`, () =>
          evaluateCandidate(candidate.url, athlete, tag),
        )
        if (!evaluated || !evaluated.evaluation.is_real_brand) continue
        const { evaluation } = evaluated

        // Validated (syntax + MX) or null. Reads the brand's own pages first;
        // the paid reader only if they show nothing.
        const contact = await run(`contact-${candidate.domain}`, () =>
          findContactEmail(
            candidate.domain,
            [evaluation.contact_email, ...evaluated.pageEmails],
            contactDeps,
            evaluated.contactLinks,
          ),
        )

        const stored = await run(`store-${candidate.domain}`, async () => {
          const { data: brand, error } = await supabase
            .from('brands')
            .upsert(
              {
                domain: candidate.domain,
                name: evaluation.name,
                description: evaluation.description,
                categories: evaluation.categories,
                contact_email: contact.email,
                contact_checked_at: new Date().toISOString(),
                source_urls: [candidate.url],
                // Brands are visible to every athlete: never record the
                // athlete's own search text or interest tag here.
                discovered_via: focus ? 'tavily:focused-search' : 'tavily:regular',
                verified_at: new Date().toISOString(),
              },
              { onConflict: 'domain' },
            )
            .select('id, logo_checked_at')
            .single()
          if (error) throw new Error(error.message)

          if (evaluation.good_fit) {
            const { error: matchError } = await supabase.from('brand_matches').upsert(
              {
                athlete_id: athleteId,
                brand_id: brand.id,
                fit_reason: evaluation.fit_reason,
                fit_verdicts: evaluated.verdicts,
                search_focus: focus,
              },
              { onConflict: 'athlete_id,brand_id', ignoreDuplicates: true },
            )
            if (matchError) throw new Error(matchError.message)
          }
          return {
            brandId: brand.id,
            matched: evaluation.good_fit,
            logoCheckedAt: brand.logo_checked_at,
          }
        })
        await checkLogo({ id: stored.brandId, domain: candidate.domain, logo_checked_at: stored.logoCheckedAt })

        brandsFound += 1
        if (stored.matched) matchedBrandIds.push(stored.brandId)
      }
    }

    const matchesCreated = matchedBrandIds.length
    await run('finish-run', async () => {
      await supabase
        .from('discovery_runs')
        .update({
          status: 'completed',
          brands_found: brandsFound,
          matches_created: matchesCreated,
          finished_at: new Date().toISOString(),
        })
        .eq('id', runId)

      // A match is only actionable if there's somewhere to send the outreach.
      const { count } = await supabase
        .from('brands')
        .select('id', { count: 'exact', head: true })
        .in('id', matchedBrandIds)
        .not('contact_email', 'is', null)
      await track('discovery_run_completed', athleteId, {
        run_id: runId,
        kind: focus ? 'focused' : 'regular',
        brands_found: brandsFound,
        matches_created: matchesCreated,
        matches_with_email: count ?? 0,
      })
    })

    return { brandsFound, matchesCreated }
  },
)
