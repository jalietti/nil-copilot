import { describe, expect, it, vi } from 'vitest'
import {
  HTML_MAX_BYTES,
  LOGO_MAX_BYTES,
  detectImage,
  fetchBrandLogo,
  guardedFetch,
  isBlockedAddress,
  isBlockedHostname,
  logoCandidates,
  type LogoFetchDeps,
} from '@/lib/brand-logo'

const PAGE = 'https://ridgeline.test/'
const FALLBACK = 'https://ridgeline.test/apple-touch-icon.png'

const PNG = pngOf(64, 64)
const JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, // APP0 segment, skipped
  0xff, 0xc0, 0, 11, 8, 0, 96, 0, 128, 3, 0, 0, // SOF0: 128x96
])
const GIF = new TextEncoder().encode('GIF89a\x30\x00\x30\x00\x00\x00')
const WEBP = new TextEncoder().encode('RIFF\x10\x00\x00\x00WEBPVP8 ')
// One 48x48 BMP entry: directory (6 + 16 bytes), then a BITMAPINFOHEADER at 22.
const ICO = new Uint8Array([
  0, 0, 1, 0, 1, 0,
  48, 48, 0, 0, 1, 0, 32, 0, 40, 0, 0, 0, 22, 0, 0, 0,
  40, 0, 0, 0, 48, 0, 0, 0, 96, 0, 0, 0, ...new Array(12).fill(0),
])

function pngOf(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, height)
  return bytes
}

describe('logoCandidates', () => {
  it('prefers apple-touch-icon, then large icons, then the origin fallback', () => {
    const html = `<head>
      <link rel="icon" href="/favicon-16.png" sizes="16x16">
      <link rel="icon" type="image/png" href="/icon-192.png" sizes="192x192">
      <link rel="apple-touch-icon" href="/apple.png">
    </head>`
    expect(logoCandidates(html, PAGE)).toEqual([
      'https://ridgeline.test/apple.png',
      'https://ridgeline.test/icon-192.png',
      FALLBACK,
    ])
  })

  it('orders large icons by size and keeps at most three', () => {
    const html = `
      <link rel="icon" href="/a.png" sizes="64x64">
      <link rel="shortcut icon" href="/b.png" sizes="128x128">
      <link rel="apple-touch-icon-precomposed" href="/c.png">
      <link rel="icon" href="/d.png" sizes="96x96">`
    expect(logoCandidates(html, PAGE)).toEqual([
      'https://ridgeline.test/c.png',
      'https://ridgeline.test/b.png',
      'https://ridgeline.test/d.png',
    ])
  })

  it('resolves relative and protocol-relative URLs against the page and dedupes', () => {
    const html = `
      <link href="icons/touch.png" rel="apple-touch-icon">
      <link rel='apple-touch-icon' href='//cdn.ridgeline.test/t.png?v=1&amp;x=2'>
      <link rel="apple-touch-icon" href="/shop/icons/touch.png">`
    expect(logoCandidates(html, 'https://ridgeline.test/shop/')).toEqual([
      'https://ridgeline.test/shop/icons/touch.png',
      'https://cdn.ridgeline.test/t.png?v=1&x=2',
      FALLBACK,
    ])
  })

  it('ignores svg, data:, non-https and non-icon links, and never uses og:image', () => {
    const html = `
      <meta property="og:image" content="https://ridgeline.test/banner.jpg">
      <link rel="icon" href="/logo.svg">
      <link rel="icon" href="/logo.SVGZ">
      <link rel="icon" type="image/svg+xml" href="/vector">
      <link rel="mask-icon" href="/mask.png">
      <link rel="icon" href="data:image/png;base64,iVBORw0KGgo=">
      <link rel="icon" href="javascript:alert(1)">
      <link rel="icon" href="http://ridgeline.test/plain.png">
      <link rel="stylesheet" href="/site.css">`
    expect(logoCandidates(html, PAGE)).toEqual([FALLBACK])
  })

  it('returns just the fallback for a page without icon links', () => {
    expect(logoCandidates('', PAGE)).toEqual([FALLBACK])
  })
})

describe('isBlockedHostname', () => {
  it.each([
    'localhost',
    'api.localhost',
    'printer.local',
    'metadata.google.internal',
    'intranet',
    '127.0.0.1',
    '10.0.0.5',
    '[::1]',
    '::1',
    '0x7f000001',
    '2130706433',
  ])('blocks %s', (host) => expect(isBlockedHostname(host)).toBe(true))

  it.each(['ridgeline.test', 'www.brand.com', 'cdn.shopify.com'])('allows %s', (host) =>
    expect(isBlockedHostname(host)).toBe(false),
  )
})

describe('isBlockedAddress', () => {
  it.each([
    ['0.0.0.0', 'this network'],
    ['10.1.2.3', 'private 10/8'],
    ['100.64.0.1', 'CGNAT'],
    ['100.127.255.255', 'CGNAT top'],
    ['127.0.0.1', 'loopback'],
    ['169.254.169.254', 'link-local / cloud metadata'],
    ['172.16.0.1', 'private 172.16/12'],
    ['172.31.255.255', 'private 172.16/12 top'],
    ['192.0.0.8', 'IETF protocol assignments'],
    ['192.0.2.1', 'TEST-NET-1'],
    ['192.168.1.1', 'private 192.168/16'],
    ['198.18.0.1', 'benchmarking'],
    ['198.51.100.7', 'TEST-NET-2'],
    ['203.0.113.9', 'TEST-NET-3'],
    ['224.0.0.1', 'multicast'],
    ['240.0.0.1', 'reserved'],
    ['255.255.255.255', 'broadcast'],
    ['::', 'unspecified v6'],
    ['::1', 'loopback v6'],
    ['fc00::1', 'ULA'],
    ['fd12:3456::1', 'ULA fd'],
    ['fe80::1', 'link-local v6'],
    ['fec0::1', 'site-local v6'],
    ['ff02::1', 'multicast v6'],
    ['2001:db8::1', 'documentation v6'],
    ['::ffff:127.0.0.1', 'v4-mapped loopback'],
    ['::ffff:10.0.0.1', 'v4-mapped private'],
    ['::ffff:a9fe:a9fe', 'v4-mapped metadata (hex form)'],
    ['64:ff9b::a9fe:a9fe', 'NAT64 to metadata'],
    ['not-an-ip', 'garbage'],
  ])('blocks %s (%s)', (address) => expect(isBlockedAddress(address)).toBe(true))

  it.each(['93.184.216.34', '172.32.0.1', '100.128.0.1', '2606:4700::1111', '::ffff:93.184.216.34'])(
    'allows public %s',
    (address) => expect(isBlockedAddress(address)).toBe(false),
  )
})

describe('detectImage', () => {
  it.each([
    [PNG, 'image/png', 'png'],
    [JPEG, 'image/jpeg', 'jpg'],
    [GIF, 'image/gif', 'gif'],
    [WEBP, 'image/webp', 'webp'],
    [ICO, 'image/x-icon', 'ico'],
  ])('recognizes %#', (bytes, contentType, ext) => {
    expect(detectImage(bytes)).toEqual({ contentType, ext })
  })

  it('rejects svg, xml and html, whatever the file was called', () => {
    const enc = (s: string) => new TextEncoder().encode(s)
    expect(detectImage(enc('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull()
    expect(detectImage(enc('<?xml version="1.0"?><svg/>'))).toBeNull()
    // e.g. a soft-404 page served as /apple-touch-icon.png
    expect(detectImage(enc('<!doctype html><html><body>Not found</body></html>'))).toBeNull()
    expect(detectImage(new Uint8Array([0x89, 0x50]))).toBeNull()
  })
})

// --- guarded fetching, with injected fetch + DNS ---------------------------

const PUBLIC_IP = [{ address: '93.184.216.34', family: 4 }]

function body(bytes: Uint8Array, chunk = 64 * 1024): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close()
      controller.enqueue(bytes.slice(offset, offset + chunk))
      offset += chunk
    },
  })
}

function response(status: number, init: { bytes?: Uint8Array; headers?: Record<string, string> } = {}) {
  return new Response(init.bytes ? body(init.bytes) : null, { status, headers: init.headers })
}

function deps(
  routes: Record<string, () => Response>,
  lookup: LogoFetchDeps['lookup'] = async () => PUBLIC_IP,
): LogoFetchDeps & { fetch: ReturnType<typeof vi.fn> } {
  const fetch = vi.fn(async (url: string) => {
    const route = routes[url]
    if (!route) return response(404)
    return route()
  })
  return { fetch, lookup }
}

describe('guardedFetch', () => {
  it('refuses http, blocked hosts and private DNS answers before any request', async () => {
    const d = deps({}, async (host) =>
      host === 'evil.test' ? [{ address: '10.0.0.1', family: 4 }] : PUBLIC_IP,
    )
    await expect(guardedFetch('http://ridgeline.test/', d, { maxBytes: 10 })).rejects.toThrow(/https/)
    await expect(guardedFetch('https://169.254.169.254/', d, { maxBytes: 10 })).rejects.toThrow(/host/)
    await expect(guardedFetch('https://evil.test/', d, { maxBytes: 10 })).rejects.toThrow(/private/)
    expect(d.fetch).not.toHaveBeenCalled()
  })

  it('rejects a host if ANY of its addresses is private', async () => {
    const d = deps({}, async () => [...PUBLIC_IP, { address: 'fd00::1', family: 6 }])
    await expect(guardedFetch('https://ridgeline.test/', d, { maxBytes: 10 })).rejects.toThrow(/private/)
  })

  it('sends no credentials and does not follow redirects automatically', async () => {
    const d = deps({ 'https://ridgeline.test/a.png': () => response(200, { bytes: PNG }) })
    await guardedFetch('https://ridgeline.test/a.png', d, { maxBytes: LOGO_MAX_BYTES })
    const init = d.fetch.mock.calls[0][1] as RequestInit
    expect(init.redirect).toBe('manual')
    expect(init.credentials).toBe('omit')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('follows a redirect only after re-validating the next hop', async () => {
    const d = deps(
      {
        'https://ridgeline.test/a.png': () =>
          response(302, { headers: { location: 'https://metadata.test/latest' } }),
      },
      async (host) => (host === 'metadata.test' ? [{ address: '169.254.169.254', family: 4 }] : PUBLIC_IP),
    )
    await expect(
      guardedFetch('https://ridgeline.test/a.png', d, { maxBytes: LOGO_MAX_BYTES }),
    ).rejects.toThrow(/private/)
    expect(d.fetch).toHaveBeenCalledTimes(1)
  })

  it('refuses a redirect down to http', async () => {
    const d = deps({
      'https://ridgeline.test/a.png': () =>
        response(301, { headers: { location: 'http://ridgeline.test/a.png' } }),
    })
    await expect(
      guardedFetch('https://ridgeline.test/a.png', d, { maxBytes: LOGO_MAX_BYTES }),
    ).rejects.toThrow(/https/)
  })

  it('follows relative redirects, at most three hops', async () => {
    const ok = deps({
      'https://ridgeline.test/a': () => response(302, { headers: { location: '/b' } }),
      'https://ridgeline.test/b': () => response(200, { bytes: PNG }),
    })
    const res = await guardedFetch('https://ridgeline.test/a', ok, { maxBytes: LOGO_MAX_BYTES })
    expect(res.url).toBe('https://ridgeline.test/b')
    expect(res.bytes).toEqual(PNG)

    const loop = deps({ 'https://ridgeline.test/a': () => response(302, { headers: { location: '/a' } }) })
    await expect(guardedFetch('https://ridgeline.test/a', loop, { maxBytes: 10 })).rejects.toThrow(
      /redirects/,
    )
    expect(loop.fetch).toHaveBeenCalledTimes(4)
  })

  it('aborts a body that grows past the cap, and reports truncation when allowed', async () => {
    const big = new Uint8Array(LOGO_MAX_BYTES + 1)
    big.set(PNG)
    const d = deps({ 'https://ridgeline.test/big.png': () => response(200, { bytes: big }) })
    await expect(
      guardedFetch('https://ridgeline.test/big.png', d, { maxBytes: LOGO_MAX_BYTES }),
    ).rejects.toThrow(/too large/)

    const res = await guardedFetch('https://ridgeline.test/big.png', d, {
      maxBytes: LOGO_MAX_BYTES,
      truncate: true,
    })
    expect(res.truncated).toBe(true)
    expect(res.bytes.length).toBe(LOGO_MAX_BYTES)
  })

  it('rejects an oversized content-length without reading the body', async () => {
    const d = deps({
      'https://ridgeline.test/big.png': () =>
        response(200, { bytes: PNG, headers: { 'content-length': String(LOGO_MAX_BYTES + 1) } }),
    })
    await expect(
      guardedFetch('https://ridgeline.test/big.png', d, { maxBytes: LOGO_MAX_BYTES }),
    ).rejects.toThrow(/too large/)
  })

  it('rejects non-2xx responses', async () => {
    const d = deps({})
    await expect(guardedFetch('https://ridgeline.test/x', d, { maxBytes: 10 })).rejects.toThrow(/404/)
  })
})

describe('fetchBrandLogo', () => {
  const html = (links: string) =>
    new TextEncoder().encode(`<!doctype html><html><head>${links}</head><body>Shop</body></html>`)
  const htmlResponse = (links: string) => () =>
    response(200, { bytes: html(links), headers: { 'content-type': 'text/html; charset=utf-8' } })

  it('returns the first candidate that is a real image', async () => {
    const d = deps({
      'https://ridgeline.test/': htmlResponse(
        '<link rel="apple-touch-icon" href="/fake.png"><link rel="icon" sizes="192x192" href="/real.png">',
      ),
      // An html file named .png must not be accepted.
      'https://ridgeline.test/fake.png': () =>
        response(200, { bytes: html(''), headers: { 'content-type': 'image/png' } }),
      'https://ridgeline.test/real.png': () => response(200, { bytes: PNG }),
    })
    const { logo, skipped } = await fetchBrandLogo('ridgeline.test', d)
    expect(logo).toEqual({ bytes: PNG, contentType: 'image/png', ext: 'png' })
    expect(skipped).toEqual([expect.stringMatching(/fake\.png.*not a supported image/)])
  })

  it('falls back to /apple-touch-icon.png when the homepage is not html', async () => {
    const d = deps({
      'https://ridgeline.test/': () =>
        response(200, { bytes: PNG, headers: { 'content-type': 'application/json' } }),
      [FALLBACK]: () => response(200, { bytes: ICO }),
    })
    const { logo } = await fetchBrandLogo('ridgeline.test', d)
    expect(logo?.ext).toBe('ico')
  })

  it('resolves candidates against the final page URL after a redirect', async () => {
    const d = deps({
      'https://ridgeline.test/': () => response(301, { headers: { location: 'https://www.ridgeline.test/' } }),
      'https://www.ridgeline.test/': htmlResponse('<link rel="apple-touch-icon" href="/t.png">'),
      'https://www.ridgeline.test/t.png': () => response(200, { bytes: JPEG }),
    })
    const { logo } = await fetchBrandLogo('ridgeline.test', d)
    expect(logo?.ext).toBe('jpg')
  })

  it('returns null with reasons when nothing usable is found, never throwing', async () => {
    const d = deps({ 'https://ridgeline.test/': htmlResponse('') })
    const { logo, skipped } = await fetchBrandLogo('ridgeline.test', d)
    expect(logo).toBeNull()
    expect(skipped).toEqual([expect.stringMatching(/apple-touch-icon\.png.*404/)])
  })

  it('refuses a blocked brand domain outright', async () => {
    const d = deps({})
    const { logo, skipped } = await fetchBrandLogo('localhost', d)
    expect(logo).toBeNull()
    expect(skipped).toHaveLength(1)
    expect(d.fetch).not.toHaveBeenCalled()
  })

  it('passes over pixel bombs and tracking pixels for the next candidate', async () => {
    const d = deps({
      'https://ridgeline.test/': htmlResponse(
        '<link rel="apple-touch-icon" href="/bomb.png"><link rel="icon" sizes="192x192" href="/dot.png">',
      ),
      'https://ridgeline.test/bomb.png': () => response(200, { bytes: pngOf(30000, 30000) }),
      'https://ridgeline.test/dot.png': () => response(200, { bytes: pngOf(1, 1) }),
      [FALLBACK]: () => response(200, { bytes: PNG }),
    })
    const { logo, skipped } = await fetchBrandLogo('ridgeline.test', d)
    expect(logo?.bytes).toEqual(PNG)
    expect(skipped).toEqual([
      expect.stringMatching(/bomb\.png: too large \(30000x30000\)/),
      expect.stringMatching(/dot\.png: too small \(1x1\)/),
    ])
  })

  it('connects only to the addresses it validated', async () => {
    const d = deps({ 'https://ridgeline.test/': htmlResponse('') })
    await fetchBrandLogo('ridgeline.test', d)
    expect(d.fetch.mock.calls[0][1]).toMatchObject({ addresses: PUBLIC_IP })
  })
})

describe('logoCandidates on hostile HTML', () => {
  it('stays linear on a page of unclosed <link tags', () => {
    const hostile = '<link '.repeat(HTML_MAX_BYTES / 6)
    const started = performance.now()
    expect(logoCandidates(hostile, PAGE)).toEqual([FALLBACK])
    expect(performance.now() - started).toBeLessThan(100)
  })

  it('only reads links in <head>', () => {
    const html = '<head><title>x</title></head><body><link rel="apple-touch-icon" href="/late.png"></body>'
    expect(logoCandidates(html, PAGE)).toEqual([FALLBACK])
  })

  it('keeps tag positions right after characters that lengthen when lowercased', () => {
    const html = '<head><title>İstanbul İplik</title><link rel="apple-touch-icon" href="/t.png"></head>'
    expect(logoCandidates(html, PAGE)[0]).toBe('https://ridgeline.test/t.png')
  })

  it('does not mistake <linkfoo> for a link tag', () => {
    expect(logoCandidates('<linkfoo rel="apple-touch-icon" href="/x.png">', PAGE)).toEqual([FALLBACK])
  })
})
