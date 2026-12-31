import type { LookupAddress } from 'node:dns'
import { lookup as dnsLookup } from 'node:dns/promises'
import { request } from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { Readable } from 'node:stream'
import { imageSize } from './image-size'

// A brand's logo, taken from its own homepage icon (apple-touch-icon or a
// large <link rel="icon">) once, during discovery, and copied into our own
// storage. Fetching arbitrary URLs from a page we don't control is an SSRF
// risk, so every request here goes through guardedFetch: https only, no
// private/internal hosts (checked against DNS on every redirect hop, and the
// connection pinned to the addresses that were checked, so a second DNS
// answer can't swap in a private one), short timeouts, hard size cap, no
// credentials. Files are accepted by their magic bytes and a sane pixel size
// only; SVG (which can carry script) is never accepted.
// Server-only (node:dns, node:https). The browser-side URL helper is brand-logo-url.ts.

export const LOGO_MAX_BYTES = 200 * 1024 // matches the brand-logos bucket limit
// Icon <link>s live in <head>, which is nearly always far smaller than this.
// The cap also bounds the HTML scan below.
export const HTML_MAX_BYTES = 64 * 1024
export const FETCH_TIMEOUT_MS = 5000
// One brand's whole lookup (homepage + every icon tried), so a slow site
// can't hold a discovery step for long.
export const LOGO_DEADLINE_MS = 10_000
// Smaller is a tracking pixel or blank; larger is a pixel bomb for a 72px tile.
export const MIN_LOGO_PX = 16
export const MAX_LOGO_PX = 1024
export const MAX_REDIRECTS = 3
export const MAX_CANDIDATES = 3
// Below this an icon is a browser-tab favicon, too blurry for a logo tile.
const LARGE_ICON_PX = 64
const USER_AGENT = 'Mozilla/5.0 (compatible; RookiePitch/1.0; brand lookup)'

export class LogoFetchError extends Error {}

// --- candidates from the homepage HTML -----------------------------------

interface IconLink {
  url: string
  touch: boolean
  size: number
}

const ATTRIBUTE = /([a-z][a-z0-9:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x0*2f;|&#0*47;/gi, '/')
}

function attributes(tagBody: string): Map<string, string> {
  const attrs = new Map<string, string>()
  for (const [, name, dq, sq, bare] of tagBody.matchAll(ATTRIBUTE)) {
    const key = name.toLowerCase()
    if (!attrs.has(key)) attrs.set(key, decodeEntities(dq ?? sq ?? bare ?? '').trim())
  }
  return attrs
}

// The largest edge in a `sizes` attribute ("16x16 32x32" → 32); "any" or
// missing → 0 (unknown).
function largestSize(sizes: string | undefined): number {
  let largest = 0
  for (const token of (sizes ?? '').split(/\s+/)) {
    const match = /^(\d+)x(\d+)$/i.exec(token)
    if (match) largest = Math.max(largest, Math.min(Number(match[1]), Number(match[2])))
  }
  return largest
}

function resolveHttps(href: string, pageUrl: string): URL | null {
  try {
    const url = new URL(href, pageUrl)
    return url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

function iconLink(tagBody: string, pageUrl: string): IconLink | null {
  const attrs = attributes(tagBody)
  const rel = (attrs.get('rel') ?? '').toLowerCase().split(/\s+/)
  const touch = rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed')
  if (!touch && !rel.includes('icon')) return null
  if ((attrs.get('type') ?? '').toLowerCase() === 'image/svg+xml') return null
  const href = attrs.get('href')
  if (!href) return null
  // data:, javascript:, http: and garbage all fail here.
  const url = resolveHttps(href, pageUrl)
  if (!url || /\.svgz?$/i.test(url.pathname)) return null
  return { url: url.toString(), touch, size: largestSize(attrs.get('sizes')) }
}

// The body of every <link ...> tag in the page's <head>. A linear indexOf
// scan, not a regex: `<link\b[^>]*>` backtracks quadratically on a hostile
// page full of unclosed `<link ` and would block the event loop.
function linkTagBodies(html: string): string[] {
  // ASCII-only lowercasing keeps indexes aligned with `html` (toLowerCase
  // can lengthen a string, e.g. "İ", shifting every slice after it).
  const lower = html.replace(/[A-Z]+/g, (s) => s.toLowerCase())
  const headEnd = [lower.indexOf('</head'), lower.indexOf('<body')].filter((i) => i >= 0)
  const end = headEnd.length > 0 ? Math.min(...headEnd) : lower.length
  const bodies: string[] = []
  let i = lower.indexOf('<link', 0)
  while (i >= 0 && i < end) {
    const after = lower.charCodeAt(i + 5)
    const close = lower.indexOf('>', i + 5)
    if (close < 0) break // unclosed tag: nothing further can be a complete tag
    // `<linkfoo` isn't a link tag; the next char must end the tag name.
    if (after === 0x3e || after === 0x2f || /\s/.test(lower[i + 5])) {
      bodies.push(html.slice(i + 5, close))
    }
    i = lower.indexOf('<link', close + 1)
  }
  return bodies
}

// Absolute icon URLs worth trying, best first: apple-touch icons, then large
// icons, then /apple-touch-icon.png on the page's origin (many sites serve it
// without linking it), then small icons. Deduped, capped. Never og:image —
// that's a social banner, not a logo.
export function logoCandidates(html: string, pageUrl: string): string[] {
  const links = linkTagBodies(html)
    .map((body) => iconLink(body, pageUrl))
    .filter((link): link is IconLink => link !== null)
  const bySize = (a: IconLink, b: IconLink) => b.size - a.size
  const icons = links.filter((l) => !l.touch).sort(bySize)
  const ordered = [
    ...links.filter((l) => l.touch).sort(bySize).map((l) => l.url),
    ...icons.filter((l) => l.size >= LARGE_ICON_PX).map((l) => l.url),
    new URL('/apple-touch-icon.png', pageUrl).toString(),
    ...icons.filter((l) => l.size < LARGE_ICON_PX).map((l) => l.url),
  ]
  return [...new Set(ordered)].slice(0, MAX_CANDIDATES)
}

// --- SSRF guard ------------------------------------------------------------

// Everything that isn't the public internet. Node's BlockList also matches
// IPv4-mapped IPv6 (::ffff:10.0.0.1) against the IPv4 ranges.
const BLOCKED = new BlockList()
for (const [network, prefix] of [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // TEST-NET-1
  ['192.88.99.0', 24], // 6to4 relay
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // TEST-NET-2
  ['203.0.113.0', 24], // TEST-NET-3
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved + broadcast
] as const) {
  BLOCKED.addSubnet(network, prefix, 'ipv4')
}
for (const [network, prefix] of [
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  ['::', 96], // deprecated IPv4-compatible
  ['64:ff9b::', 96], // NAT64 (could reach any IPv4, including private)
  ['64:ff9b:1::', 48], // local-use NAT64
  ['100::', 64], // discard
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4 (embeds an arbitrary IPv4)
  ['fc00::', 7], // unique local (ULA)
  ['fe80::', 10], // link-local
  ['fec0::', 10], // site-local (deprecated)
  ['ff00::', 8], // multicast
] as const) {
  BLOCKED.addSubnet(network, prefix, 'ipv6')
}

export function isBlockedAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 0) return true
  return BLOCKED.check(address, version === 4 ? 'ipv4' : 'ipv6')
}

// Hosts refused before DNS: IP literals (in any notation — we only ever
// fetch by name), single-label names, and internal-only suffixes.
export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '')
  if (host.includes(':') || host.startsWith('[')) return true
  if (!host.includes('.')) return true
  const tld = host.slice(host.lastIndexOf('.') + 1)
  // No real TLD is numeric; this catches 10.0.0.5, 0x7f.1, etc.
  if (/^(?:\d+|0x[0-9a-f]*)$/.test(tld)) return true
  return /(?:^|\.)(?:localhost|local|internal|localdomain|home\.arpa)$/.test(host)
}

export type HostLookup = (hostname: string) => Promise<LookupAddress[]>

// A fetch that connects only to `addresses` (already validated).
export type PinnedFetch = (
  url: string,
  init: RequestInit & { signal: AbortSignal; addresses: LookupAddress[] },
) => Promise<Response>

export interface LogoFetchDeps {
  fetch: PinnedFetch
  lookup: HostLookup
}

// node:https instead of global fetch, because only it lets us supply the
// DNS answer: the socket connects to the addresses assertFetchable checked,
// while SNI, the Host header and certificate checks still use the hostname.
// No agent (no reused keep-alive socket), no redirects or cookies (https
// never does either), identity encoding so the byte cap counts wire bytes.
export const pinnedFetch: PinnedFetch = (url, { signal, addresses, headers }) =>
  new Promise((resolve, reject) => {
    const pinned: LookupFunction = (_hostname, options, callback) => {
      if (options.all) return callback(null, addresses)
      const match = addresses.find((a) => !options.family || a.family === options.family) ?? addresses[0]
      callback(null, match.address, match.family)
    }
    const req = request(
      url,
      {
        method: 'GET',
        agent: false,
        signal,
        lookup: pinned,
        headers: { ...(headers as Record<string, string>), 'accept-encoding': 'identity' },
      },
      (res) => {
        const responseHeaders = new Headers()
        for (const [name, value] of Object.entries(res.headers)) {
          if (value !== undefined) responseHeaders.set(name, Array.isArray(value) ? value.join(', ') : value)
        }
        const status = res.statusCode ?? 502
        const noBody = status === 204 || status === 205 || status === 304
        if (noBody) res.resume()
        try {
          resolve(
            new Response(noBody ? null : (Readable.toWeb(res) as ReadableStream<Uint8Array>), {
              status,
              headers: responseHeaders,
            }),
          )
        } catch (error) {
          res.destroy()
          reject(error)
        }
      },
    )
    req.on('error', reject)
    req.end()
  })

export const defaultLogoFetchDeps: LogoFetchDeps = {
  fetch: pinnedFetch,
  lookup: (hostname) => dnsLookup(hostname, { all: true, verbatim: true }),
}

// getaddrinfo can't be cancelled; stop waiting on it when the deadline hits.
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

async function assertFetchable(
  rawUrl: string,
  lookup: HostLookup,
  signal: AbortSignal,
): Promise<{ url: URL; addresses: LookupAddress[] }> {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new LogoFetchError('invalid URL')
  }
  if (url.protocol !== 'https:') throw new LogoFetchError('only https URLs are fetched')
  if (url.username || url.password) throw new LogoFetchError('URL carries credentials')
  if (url.port && url.port !== '443') throw new LogoFetchError('non-standard port')
  if (isBlockedHostname(url.hostname)) throw new LogoFetchError(`blocked host ${url.hostname}`)
  let addresses: LookupAddress[]
  try {
    addresses = await untilAborted(lookup(url.hostname), signal)
  } catch {
    if (signal.aborted) throw new LogoFetchError(`timed out resolving ${url.hostname}`)
    throw new LogoFetchError(`DNS lookup failed for ${url.hostname}`)
  }
  if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
    throw new LogoFetchError(`${url.hostname} resolves to a private or reserved address`)
  }
  return { url, addresses }
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

interface CappedBody {
  bytes: Uint8Array
  truncated: boolean
}

async function readCapped(res: Response, maxBytes: number, truncate: boolean): Promise<CappedBody> {
  const declared = Number(res.headers.get('content-length'))
  if (!truncate && declared > maxBytes) {
    await res.body?.cancel()
    throw new LogoFetchError(`too large (${declared} bytes)`)
  }
  if (!res.body) return { bytes: new Uint8Array(0), truncated: false }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (total + value.length > maxBytes) {
      await reader.cancel()
      if (!truncate) throw new LogoFetchError(`too large (over ${maxBytes} bytes)`)
      chunks.push(value.subarray(0, maxBytes - total))
      total = maxBytes
      return { bytes: concat(chunks, total), truncated: true }
    }
    chunks.push(value)
    total += value.length
  }
  return { bytes: concat(chunks, total), truncated: false }
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export interface GuardedFetchOptions {
  maxBytes: number
  // Keep the first maxBytes instead of failing (for HTML, where only the
  // <head> matters).
  truncate?: boolean
  accept?: string
  // An outer deadline (the whole brand's lookup) on top of the per-fetch one.
  deadline?: AbortSignal
}

export interface GuardedResponse {
  url: string // after redirects
  bytes: Uint8Array
  contentType: string
  truncated: boolean
}

// One GET under the SSRF rules above. Redirects are followed by hand so every
// hop is re-validated; one timeout covers the whole chain and the body.
// Throws LogoFetchError (or a network/abort error) on anything refused.
export async function guardedFetch(
  input: string,
  deps: LogoFetchDeps,
  options: GuardedFetchOptions,
): Promise<GuardedResponse> {
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS)
  const signal = options.deadline ? AbortSignal.any([timeout, options.deadline]) : timeout
  let url = input
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const { addresses } = await assertFetchable(url, deps.lookup, signal)
    const res = await deps.fetch(url, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'omit',
      signal,
      addresses,
      headers: { accept: options.accept ?? '*/*', 'user-agent': USER_AGENT },
    })
    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get('location')
      await res.body?.cancel()
      if (!location) throw new LogoFetchError(`redirect without a location from ${url}`)
      url = new URL(location, url).toString()
      continue
    }
    if (!res.ok) {
      await res.body?.cancel()
      throw new LogoFetchError(`HTTP ${res.status}`)
    }
    const { bytes, truncated } = await readCapped(res, options.maxBytes, options.truncate ?? false)
    return { url, bytes, contentType: res.headers.get('content-type') ?? '', truncated }
  }
  throw new LogoFetchError(`more than ${MAX_REDIRECTS} redirects`)
}

// --- validating what came back -------------------------------------------

export type LogoExt = 'png' | 'jpg' | 'gif' | 'webp' | 'ico'

export interface ImageKind {
  contentType: string
  ext: LogoExt
}

const startsWith = (bytes: Uint8Array, prefix: number[], offset = 0) =>
  bytes.length >= offset + prefix.length && prefix.every((b, i) => bytes[offset + i] === b)
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0))

// The image type from the file's magic bytes. The server's content-type is
// never trusted: a soft-404 HTML page served as image/png gets null here.
// SVG has no magic bytes and is deliberately unsupported.
export function detectImage(bytes: Uint8Array): ImageKind | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { contentType: 'image/png', ext: 'png' }
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { contentType: 'image/jpeg', ext: 'jpg' }
  if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) {
    return { contentType: 'image/gif', ext: 'gif' }
  }
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) {
    return { contentType: 'image/webp', ext: 'webp' }
  }
  // ICONDIR: reserved 0, type 1 (icon), at least one image.
  if (startsWith(bytes, [0, 0, 1, 0]) && bytes.length >= 6 && bytes[4] + bytes[5] * 256 > 0) {
    return { contentType: 'image/x-icon', ext: 'ico' }
  }
  return null
}

// --- the whole lookup ------------------------------------------------------

export interface BrandLogo extends ImageKind {
  bytes: Uint8Array
}

export interface BrandLogoResult {
  logo: BrandLogo | null
  // Why each URL tried was passed over, for the job's step output.
  skipped: string[]
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error))

// A usable logo: big enough to be a mark, small enough to be safe to decode.
function sizeProblem(bytes: Uint8Array, kind: ImageKind): string | null {
  const size = imageSize(bytes, kind.ext)
  if (!size) return 'unreadable image header'
  const { width, height } = size
  if (Math.min(width, height) < MIN_LOGO_PX) return `too small (${width}x${height})`
  if (Math.max(width, height) > MAX_LOGO_PX) return `too large (${width}x${height})`
  return null
}

async function homepageCandidates(
  domain: string,
  deps: LogoFetchDeps,
  skipped: string[],
  deadline: AbortSignal,
) {
  const pageUrl = `https://${domain}/`
  try {
    const page = await guardedFetch(pageUrl, deps, {
      maxBytes: HTML_MAX_BYTES,
      truncate: true,
      accept: 'text/html',
      deadline,
    })
    if (!/^\s*(?:text\/html|application\/xhtml\+xml)/i.test(page.contentType)) {
      skipped.push(`${pageUrl}: not an HTML page`)
      return logoCandidates('', page.url)
    }
    return logoCandidates(new TextDecoder().decode(page.bytes), page.url)
  } catch (error) {
    skipped.push(`${pageUrl}: ${reason(error)}`)
    return logoCandidates('', pageUrl)
  }
}

// The brand's best usable icon, or null. Never throws: every refusal is an
// expected outcome (most sites lack a good icon) and lands in `skipped`.
export async function fetchBrandLogo(
  domain: string,
  deps: LogoFetchDeps = defaultLogoFetchDeps,
): Promise<BrandLogoResult> {
  const skipped: string[] = []
  if (!/^[a-z0-9.-]+$/i.test(domain) || isBlockedHostname(domain)) {
    return { logo: null, skipped: [`${domain}: not a fetchable brand domain`] }
  }
  const deadline = AbortSignal.timeout(LOGO_DEADLINE_MS)
  for (const url of await homepageCandidates(domain, deps, skipped, deadline)) {
    try {
      const { bytes } = await guardedFetch(url, deps, {
        maxBytes: LOGO_MAX_BYTES,
        accept: 'image/png,image/webp,image/jpeg,image/gif,image/x-icon;q=0.9',
        deadline,
      })
      const kind = detectImage(bytes)
      if (!kind) {
        skipped.push(`${url}: not a supported image`)
        continue
      }
      const problem = sizeProblem(bytes, kind)
      if (!problem) return { logo: { bytes, ...kind }, skipped }
      skipped.push(`${url}: ${problem}`)
    } catch (error) {
      skipped.push(`${url}: ${reason(error)}`)
    }
  }
  return { logo: null, skipped }
}
