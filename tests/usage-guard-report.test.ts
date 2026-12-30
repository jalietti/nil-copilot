import { expect, it, vi } from 'vitest'

const report = vi.hoisted(() => vi.fn())
vi.mock('@/lib/observability/sentry', () => ({ reportError: report }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: async () => ({ data: 'global_cap', error: null }) }),
}))

const { GLOBAL_CAP_MESSAGES, claimDailyAllowance } = await import('@/lib/usage-guard')

it('reports a reached site-wide limit once an hour, not once per refusal', async () => {
  vi.useFakeTimers()
  for (let i = 0; i < 5; i++) expect(await claimDailyAllowance('draft', 'a')).toBe(GLOBAL_CAP_MESSAGES.draft)
  expect(report).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(61 * 60 * 1000)
  await claimDailyAllowance('draft', 'a')
  expect(report).toHaveBeenCalledTimes(2)
  vi.useRealTimers()
})
