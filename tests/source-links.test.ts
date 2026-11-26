import { describe, expect, it } from 'vitest'
import { safeSources } from '@/lib/source-links'

describe('safeSources', () => {
  it('keeps http(s) urls with a host and path label', () => {
    expect(safeSources(['https://glassreef.test/about/', 'http://glassreef.test'])).toEqual([
      { href: 'https://glassreef.test/about/', label: 'glassreef.test/about' },
      { href: 'http://glassreef.test/', label: 'glassreef.test' },
    ])
  })

  it('rejects javascript:, data:, and malformed urls', () => {
    expect(safeSources(['javascript:alert(1)', 'data:text/html,hi', 'not a url', '', 'ftp://x.test/a'])).toEqual([])
  })

  it('dedupes by href', () => {
    expect(safeSources(['https://a.test/x', 'https://a.test/x'])).toHaveLength(1)
  })
})
