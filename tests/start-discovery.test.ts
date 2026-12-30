import { beforeEach, describe, expect, it, vi } from 'vitest'

// The order matters: only a request that holds the one in-flight slot may use
// up site-wide allowance, and a refused one must give the slot back.
const m = vi.hoisted(() => ({
  insertResult: { data: { id: 'run-1' }, error: null } as { data: unknown; error: unknown },
  claim: vi.fn(),
  send: vi.fn(),
  deleted: vi.fn(),
}))

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('@/lib/usage-guard', () => ({ claimDailyAllowance: m.claim }))
vi.mock('@/inngest/client', () => ({ inngest: { send: m.send } }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      delete: () => ({
        eq: async (_column: string, id: string) => {
          m.deleted(id)
          return { error: null }
        },
      }),
    }),
  }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'athlete-1' } } }) },
    from: (table: string) =>
      table === 'interviews'
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'i' } }) }) }) }
        : {
            select: () => ({ eq: () => ({ or: async () => ({ data: [], error: null }) }) }),
            insert: () => ({ select: () => ({ single: async () => m.insertResult }) }),
          },
  }),
}))

const { startDiscovery } = await import('@/app/(app)/brands/actions')

beforeEach(() => {
  vi.clearAllMocks()
  m.insertResult = { data: { id: 'run-1' }, error: null }
  m.claim.mockResolvedValue(null)
})

describe('startDiscovery', () => {
  it('starts the job once the allowance is claimed', async () => {
    expect(await startDiscovery()).toEqual({ ok: true })
    expect(m.send).toHaveBeenCalledOnce()
    expect(m.deleted).not.toHaveBeenCalled()
  })

  it('a click that loses the race uses up no allowance', async () => {
    m.insertResult = { data: null, error: { code: '23505', message: 'duplicate' } }
    expect(await startDiscovery()).toMatchObject({ ok: false, reason: 'in_progress' })
    expect(m.claim).not.toHaveBeenCalled()
  })

  it('removes the run and starts nothing when the allowance is used up', async () => {
    m.claim.mockResolvedValue('limit reached')
    expect(await startDiscovery()).toMatchObject({ ok: false, message: 'limit reached' })
    expect(m.deleted).toHaveBeenCalledWith('run-1')
    expect(m.send).not.toHaveBeenCalled()
  })
})
