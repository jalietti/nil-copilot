import { beforeEach, describe, expect, it, vi } from 'vitest'

const DEAL_ID = 'd0000000-0000-4000-8000-000000000009'

// What each read of the deal's messages returns, in order.
let messageReads: { id: string }[][] = []
const insert = vi.fn(async () => ({ error: null }))
const draftOutreachEmail = vi.fn(async () => ({ subject: 'Hi', body: 'Hello' }))
const claimDailyAllowance = vi.fn(async (): Promise<string | null> => null)

function table(name: string) {
  const one = async () => ({ data: { id: DEAL_ID, brand_id: 'b', status: 'draft', voice_profile: null }, error: null })
  const many = async () => ({ data: messageReads.shift() ?? [], error: null })
  const query = {
    select: () => query,
    eq: () => query,
    order: many,
    limit: many,
    single: one,
    maybeSingle: one,
    insert: name === 'messages' ? insert : undefined,
  }
  return query
}

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/observability/sentry', () => ({ reportError: vi.fn() }))
vi.mock('@/lib/usage', () => ({ withUsageContext: (_: unknown, fn: () => unknown) => fn() }))
vi.mock('@/lib/usage-guard', () => ({ CHECK_FAILED: 'check failed', claimDailyAllowance }))
vi.mock('@/lib/draft-email', () => ({ draftOutreachEmail }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'a' } } }) },
    from: table,
  }),
}))

const { generateOutreachDraft } = await import('@/app/(app)/deals/[id]/actions')

describe('generateOutreachDraft', () => {
  beforeEach(() => {
    messageReads = []
    vi.clearAllMocks()
  })

  it('writes the first email', async () => {
    expect(await generateOutreachDraft(DEAL_ID)).toEqual({})
    expect(insert).toHaveBeenCalledTimes(1)
  })

  it('does not pay for a second one when the deal already has an email', async () => {
    messageReads = [[{ id: 'm' }]]
    expect(await generateOutreachDraft(DEAL_ID)).toEqual({})
    expect(draftOutreachEmail).not.toHaveBeenCalled()
  })

  it('keeps the email that landed first while this one was being written', async () => {
    messageReads = [[], [{ id: 'm' }]]
    expect(await generateOutreachDraft(DEAL_ID)).toEqual({})
    expect(insert).not.toHaveBeenCalled()
  })

  it('says when the daily limit is the reason, and only then', async () => {
    claimDailyAllowance.mockResolvedValueOnce('That is all for today')
    expect(await generateOutreachDraft(DEAL_ID)).toMatchObject({ limitReached: true })
    claimDailyAllowance.mockResolvedValueOnce('check failed')
    expect(await generateOutreachDraft(DEAL_ID)).toMatchObject({ error: 'check failed', limitReached: false })
  })
})
