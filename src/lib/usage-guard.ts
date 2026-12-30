import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from './supabase/admin'
import { reportError } from './observability/sentry'

// Daily limits on everything that spends Anthropic or Tavily budget: one per
// athlete, and one across the whole site so a wave of new accounts can't run
// up the bill. Each action claims its unit in the database before the call
// (claim_usage, 0018), so parallel requests can't slip past. Discovery also
// has friendlier per-run rules in discovery-guard.ts.

export type CappedSource = 'draft' | 'interview' | 'discovery'

export const ATHLETE_DAILY_CAPS: Record<CappedSource, number> = {
  draft: 30,
  interview: 5,
  // Every attempt discovery-guard can allow: 6 regular + 4 focused.
  discovery: 10,
}

// Site-wide ceilings per 24 hours. At roughly 24 Tavily credits and 95k tokens
// a run, discovery is the expensive one. Raise them in Vercel (no code change)
// as the budget grows.
const DEFAULT_GLOBAL_CAPS: Record<CappedSource, number> = { draft: 200, interview: 60, discovery: 15 }
const GLOBAL_CAP_ENV: Record<CappedSource, string> = {
  draft: 'GLOBAL_DAILY_DRAFTS',
  interview: 'GLOBAL_DAILY_INTERVIEWS',
  discovery: 'GLOBAL_DAILY_DISCOVERY_RUNS',
}

// 0 is a valid setting: it pauses the feature. Anything unreadable falls back
// to the default, never to "unlimited".
export function globalDailyCap(
  source: CappedSource,
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = env[GLOBAL_CAP_ENV[source]]?.trim()
  return raw && /^\d{1,6}$/.test(raw) ? Number(raw) : DEFAULT_GLOBAL_CAPS[source]
}

export const USAGE_CAP_MESSAGES: Record<CappedSource, string> = {
  draft: `You've written ${ATHLETE_DAILY_CAPS.draft} drafts today — that's the daily limit. Try again tomorrow.`,
  interview: 'You’ve updated your interview a lot today — try again tomorrow.',
  discovery: 'You’ve used all your brand searches for today — try again tomorrow.',
}

export const GLOBAL_CAP_MESSAGE =
  'Rookie Pitch has hit its limit for today, so this one has to wait. Nothing you wrote is lost — try again tomorrow.'

export const CHECK_FAILED = 'Couldn’t check your usage just now — try again in a minute.'

// Either real demand or abuse; the owner should hear about both. Once an hour
// is enough: an error per refused click would use up the Sentry quota.
const HOUR_MS = 60 * 60 * 1000
const lastReported = new Map<CappedSource, number>()

function reportGlobalCap(source: CappedSource): void {
  const now = Date.now()
  if (now - (lastReported.get(source) ?? -Infinity) < HOUR_MS) return
  lastReported.set(source, now)
  reportError(new Error(`Site-wide daily limit reached: ${source}`), { area: 'usage-guard', source })
}

// Claims one unit of today's allowance. Returns a message for the athlete if
// there's none left, or null if they may go ahead. Fails closed: if the claim
// can't be made, no call is made, so an outage can't turn into unlimited spend.
export async function claimDailyAllowance(source: CappedSource, athleteId: string): Promise<string | null> {
  // Untyped on purpose: adding a Functions entry to the hand-written Database
  // type breaks embedded-select inference.
  const admin = createAdminClient() as unknown as SupabaseClient
  const { data, error } = await admin.rpc('claim_usage', {
    p_athlete_id: athleteId,
    p_source: source,
    p_athlete_cap: ATHLETE_DAILY_CAPS[source],
    p_global_cap: globalDailyCap(source),
  })
  if (error) {
    reportError(error, { area: 'usage-guard', source })
    return CHECK_FAILED
  }
  if (data === 'ok') return null
  if (data === 'athlete_cap') return USAGE_CAP_MESSAGES[source]
  reportGlobalCap(source)
  return GLOBAL_CAP_MESSAGE
}
