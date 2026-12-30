import { randomBytes, randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

// The daily limits through the real claim_usage function, called the way the
// server actions call it. Needs real connections: the in-process test database
// can't run two claims at once. Local Supabase only — see `npm run test:rls`.

const url = process.env.API_URL
const serviceKey = process.env.SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  throw new Error('API_URL / SERVICE_ROLE_KEY not set. Run `npx supabase start`, then `npm run test:rls`.')
}
// createAdminClient reads the app's env names.
process.env.NEXT_PUBLIC_SUPABASE_URL = url
process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey

// High enough that claims left by earlier runs can't reach the site-wide cap.
process.env.GLOBAL_DAILY_DRAFTS = '999999'
process.env.GLOBAL_DAILY_INTERVIEWS = '999999'

const { ATHLETE_DAILY_CAPS, GLOBAL_CAP_MESSAGES, USAGE_CAP_MESSAGES, claimDailyAllowance } = await import(
  '@/lib/usage-guard'
)

const admin = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function createAthlete(): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email: `cap-${randomUUID()}@example.test`,
    password: randomBytes(18).toString('base64url'),
    email_confirm: true,
  })
  if (error) throw error
  return data.user.id
}

let athlete: string
beforeAll(async () => {
  athlete = await createAthlete()
})

describe('claimDailyAllowance against the real database', () => {
  it('lets exactly the daily limit through when requests arrive at once', async () => {
    const attempts = ATHLETE_DAILY_CAPS.draft + 15
    const results = await Promise.all(
      Array.from({ length: attempts }, () => claimDailyAllowance('draft', athlete)),
    )
    expect(results.filter((r) => r === null)).toHaveLength(ATHLETE_DAILY_CAPS.draft)
    expect(results.filter((r) => r === USAGE_CAP_MESSAGES.draft)).toHaveLength(15)
  })

  it('keeps each feature’s limit separate', async () => {
    expect(await claimDailyAllowance('interview', athlete)).toBeNull()
  })

  it('stops everyone once the site-wide limit is reached', async () => {
    process.env.GLOBAL_DAILY_DRAFTS = '0'
    expect(await claimDailyAllowance('draft', await createAthlete())).toBe(GLOBAL_CAP_MESSAGES.draft)
  })
})
