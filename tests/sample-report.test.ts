import { describe, expect, it } from 'vitest'
import { SAMPLE_REPORT } from '@/lib/sample-report'

const { brand, draft, fits } = SAMPLE_REPORT

describe('SAMPLE_REPORT', () => {
  it('only uses addresses that can never belong to a real brand', () => {
    for (const address of [brand.domain, brand.contactEmail, ...brand.sources]) {
      expect(address).toMatch(/\.test(?:\/|$)/)
    }
  })

  it('shows an honest fit list, with an interest the brand doesn’t cover', () => {
    expect(fits.map((f) => f.status)).toEqual(['fits', 'fits', 'not_mentioned'])
  })

  it('keeps the pitch to the length real drafts are held to, with no price in it', () => {
    const words = draft.body.split(/\s+/).length
    expect(words).toBeGreaterThanOrEqual(80)
    expect(words).toBeLessThanOrEqual(140)
    expect(draft.body).not.toMatch(/\$/)
  })
})
