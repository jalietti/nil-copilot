import { afterEach, describe, expect, it, vi } from 'vitest'

const { reportError } = vi.hoisted(() => ({ reportError: vi.fn() }))
vi.mock('@/lib/observability/sentry', () => ({ reportError }))

import { isLeakedPassword } from '@/lib/leaked-password'

// SHA-1("password") = 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8
const SUFFIX = '1E4C9B93F3F0682250B6CF8331B7EE68FD8'
const answer = (body: string, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status }))

afterEach(() => {
  vi.restoreAllMocks()
  reportError.mockClear()
})

describe('isLeakedPassword', () => {
  it('finds a leaked password and sends only five characters of its hash', async () => {
    const fetch = answer(`0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n${SUFFIX}:9545824`)
    expect(await isLeakedPassword('password')).toBe(true)
    expect(fetch).toHaveBeenCalledOnce()
    const sent = JSON.stringify(fetch.mock.calls[0])
    expect(fetch.mock.calls[0][0]).toBe('https://api.pwnedpasswords.com/range/5BAA6')
    expect(sent).not.toContain(SUFFIX)
    expect(sent).not.toContain('"password"')
  })

  it('passes one that is not listed, and ignores padding rows (count 0)', async () => {
    answer('0018A45C4D1DEF81644B54AB7F969B88D65:3')
    expect(await isLeakedPassword('password')).toBe(false)
    answer(`${SUFFIX}:0`)
    expect(await isLeakedPassword('password')).toBe(false)
  })

  it.each([
    ['is down', () => answer('', 503)],
    ['cannot be reached', () => vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))],
  ])('lets people through when the service %s, and reports it', async (_, fail) => {
    fail()
    expect(await isLeakedPassword('password')).toBe(false)
    expect(reportError).toHaveBeenCalledOnce()
    expect(String(reportError.mock.calls[0][0])).not.toContain('5BAA6')
  })
})
