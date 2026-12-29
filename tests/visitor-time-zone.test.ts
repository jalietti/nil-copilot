import { describe, expect, it } from 'vitest'
import { visitorTimeZone } from '@/lib/visitor-time-zone'

const zoneFor = (value?: string) =>
  visitorTimeZone(new Headers(value === undefined ? {} : { 'x-vercel-ip-timezone': value }))

describe('visitorTimeZone', () => {
  it('uses the zone Vercel sends', () => {
    expect(zoneFor('Europe/Paris')).toBe('Europe/Paris')
  })

  it.each([undefined, '', 'Not/AZone', '<script>'])('falls back for %s', (value) => {
    expect(zoneFor(value)).toBe('America/Los_Angeles')
  })
})
