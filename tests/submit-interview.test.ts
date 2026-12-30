import { beforeEach, describe, expect, it, vi } from 'vitest'

// "Finish and find brands" has to do both. A later edit from the Account page
// must not: each search costs money and uses up one of the day's runs.
const m = vi.hoisted(() => ({
  existing: null as { id: string; values_customized: boolean } | null,
  saveError: null as { message: string } | null,
  startDiscovery: vi.fn(),
  redirect: vi.fn(),
}))

vi.mock('next/navigation', () => ({ redirect: m.redirect }))
vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('@/app/(app)/brands/actions', () => ({ startDiscovery: m.startDiscovery }))
vi.mock('@/lib/usage-guard', () => ({ claimDailyAllowance: async () => null }))
vi.mock('@/lib/observability/sentry', () => ({ reportError: vi.fn() }))
vi.mock('@/lib/voice-profile', () => ({ generateVoiceProfile: async () => 'voice' }))
vi.mock('@/lib/normalize-interview', () => ({
  normalizeInterview: async () => ({ categoryTags: ['swim'], values: [] }),
  fallbackTags: () => [],
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'athlete-1' } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.existing }) }) }),
      insert: async () => ({ error: m.saveError }),
      update: () => ({ eq: async () => ({ error: m.saveError }) }),
    }),
  }),
}))

const { submitInterview } = await import('@/app/(app)/interview/actions')

const ANSWERS = {
  interests: ['open water swimming'],
  brands_used: [],
  what_matters: '',
  deal_preferences: { low: 'product_only', mid: 'product_only', high: 'product_only' },
}

beforeEach(() => {
  vi.clearAllMocks()
  m.existing = null
  m.saveError = null
  m.startDiscovery.mockResolvedValue({ ok: true })
})

describe('submitInterview', () => {
  it('starts the first brand search when onboarding finishes', async () => {
    await submitInterview(ANSWERS)
    expect(m.startDiscovery).toHaveBeenCalledOnce()
    expect(m.redirect).toHaveBeenCalledWith('/brands')
  })

  it('starts no search when an existing interview is edited', async () => {
    m.existing = { id: 'i', values_customized: false }
    await submitInterview(ANSWERS)
    expect(m.startDiscovery).not.toHaveBeenCalled()
    expect(m.redirect).toHaveBeenCalledWith('/brands')
  })

  it('starts no search when the answers did not save', async () => {
    m.saveError = { message: 'nope' }
    expect((await submitInterview(ANSWERS)).error).toBeTruthy()
    expect(m.startDiscovery).not.toHaveBeenCalled()
  })

  it('finishes onboarding but says so when the search cannot start', async () => {
    m.startDiscovery.mockResolvedValue({ ok: false, reason: 'error', message: 'busy' })
    await submitInterview(ANSWERS)
    expect(m.redirect).toHaveBeenCalledWith('/brands?search=not-started')
  })
})
