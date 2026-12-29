import { describe, expect, it } from 'vitest'
import { analyticsUrl } from '@/lib/analytics-url'

describe('analyticsUrl', () => {
  it('drops ids, query strings and fragments', () => {
    expect(analyticsUrl('https://app.test/deals/3f2c1a9e-1b2c-4d3e-8f90-123456789abc?to=a@b.test#reply')).toBe(
      'https://app.test/deals/[id]',
    )
    expect(analyticsUrl('https://app.test/brands?match=3f2c1a9e-1b2c-4d3e-8f90-123456789abc')).toBe(
      'https://app.test/brands',
    )
  })
})
