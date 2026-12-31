import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LEGAL_VERSION, hasAgreedToTerms } from '@/lib/legal'

describe('hasAgreedToTerms', () => {
  it('needs the current version', () => {
    expect(hasAgreedToTerms({ user_metadata: { terms_version: LEGAL_VERSION } })).toBe(true)
    expect(hasAgreedToTerms({ user_metadata: { terms_version: '2026-12-30' } })).toBe(false)
    expect(hasAgreedToTerms({ user_metadata: {} })).toBe(false)
    expect(hasAgreedToTerms({})).toBe(false)
  })

  it('the seeded athlete is on the current version, so local logins skip the prompt', () => {
    expect(readFileSync('supabase/seed.sql', 'utf8')).toContain(`"terms_version":"${LEGAL_VERSION}"`)
  })
})
