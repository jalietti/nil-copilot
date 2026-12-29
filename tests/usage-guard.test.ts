import { describe, expect, it } from 'vitest'
import { globalDailyCap } from '@/lib/usage-guard'

describe('globalDailyCap', () => {
  it('uses the environment’s number, including 0 to pause a feature', () => {
    expect(globalDailyCap('draft', { GLOBAL_DAILY_DRAFTS: '500' })).toBe(500)
    expect(globalDailyCap('discovery', { GLOBAL_DAILY_DISCOVERY_RUNS: '0' })).toBe(0)
  })

  it.each([undefined, '', 'lots', '-1', '1e9', '99999999'])('never reads %s as unlimited', (value) => {
    expect(globalDailyCap('discovery', { GLOBAL_DAILY_DISCOVERY_RUNS: value })).toBe(15)
  })
})
