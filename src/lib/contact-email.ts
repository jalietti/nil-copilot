import { z } from 'zod'
import { siteLabel, withoutRegionSubdomain } from './domains'

// Finding a usable contact email for a discovered brand. A match without one
// is unactionable, so discovery looks harder than the homepage when it has
// to — but a bad address is worse than none: an email is only stored if it
// passes syntax + DNS MX validation. No third-party verification service.

// How long a brand's contact lookup result (found or not) is trusted before
// discovery is allowed to fetch its pages again.
export const CONTACT_RECHECK_MS = 30 * 24 * 60 * 60 * 1000

// Role local-parts, best first. Anything not listed is treated as personal.
const ROLE_RANKS: string[][] = [
  ['partnerships', 'partnership', 'partners', 'partner', 'collab', 'collabs', 'collaborations',
    'influencer', 'influencers', 'ambassador', 'ambassadors', 'sponsorship', 'sponsorships',
    'athletes', 'nil'],
  ['marketing', 'brand', 'social', 'community', 'pr', 'press', 'media'],
  ['hello', 'hi', 'hey', 'contact', 'info', 'team', 'inquiries', 'enquiries', 'general'],
  ['support', 'help', 'care', 'customercare', 'customerservice', 'service', 'sales', 'shop', 'store'],
]

// Never an outreach target.
const BLOCKED_LOCAL_PARTS = new Set([
  'noreply', 'no-reply', 'donotreply', 'do-not-reply', 'mailer-daemon', 'postmaster', 'webmaster',
  'hostmaster', 'abuse', 'privacy', 'legal', 'dmca', 'security', 'unsubscribe', 'jobs', 'careers',
  'hiring', 'recruiting', 'returns', 'orders', 'order', 'billing', 'accounts', 'accounting',
  'invoices', 'wholesale', 'example', 'email', 'name', 'yourname', 'your-email', 'user',
])

// Desks that exist but can't help with a partnership, matched on any part of
// the mailbox name (group.support@, privacy-requests@). Skipped when we choose
// an address; someone typing one in themselves is trusted.
const WRONG_DESK_PARTS = new Set([
  'privacy', 'dataprotection', 'gdpr', 'rgpd', 'dpo', 'legal', 'group', 'groups', 'wholesale', 'b2b',
  'orders', 'returns', 'warranty', 'repairs', 'accessibility', 'careers', 'jobs', 'billing',
])

// Another country's desk still works, but only when there's nothing better.
const COUNTRY_DESK = /^(?:uk|gb|eu|europe|au|aus|australia|nz|ca|canada|de|fr|jp|asia)$/

// Small brands often run on a free mailbox, and name it after themselves. One
// that doesn't carry the brand's name is usually someone else on the page (a
// distributor, a reviewer), and so is anything else off-domain.
const FREE_MAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com',
  'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com',
])

// Every repeat is bounded: this runs over whole pages we don't control, and an
// open-ended one takes quadratic time on a hostile page.
const EMAIL_PATTERN = /[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,5}\.[a-z]{2,24}/gi
const ASSET_SUFFIX = /\.(?:png|jpe?g|gif|webp|svg|avif|css|js)$/i
const emailSchema = z.string().email().max(254)

function deobfuscate(text: string): string {
  return text
    .replace(/&#0*64;|&#x0*40;|&commat;/gi, '@')
    .replace(/&#0*46;|&#x0*2e;|&period;/gi, '.')
    .replace(/\s{0,3}[[(]\s{0,3}at\s{0,3}[\])]\s{0,3}/gi, '@')
    .replace(/\s{0,3}[[(]\s{0,3}dot\s{0,3}[\])]\s{0,3}/gi, '.')
}

// All plausible email addresses in page text or HTML (including mailto:
// links), lowercased and deduped, in order of appearance.
export function extractEmails(content: string): string[] {
  const found = new Set<string>()
  for (const match of deobfuscate(content).matchAll(EMAIL_PATTERN)) {
    const email = match[0].toLowerCase().replace(/^\.+|\.+$/g, '')
    if (!ASSET_SUFFIX.test(email)) found.add(email)
  }
  return [...found]
}

// The page without its <script> and <style> blocks. indexOf, not a regex, so
// a page full of unclosed tags can't slow it down.
function withoutScripts(html: string): string {
  const lower = html.replace(/[A-Z]+/g, (s) => s.toLowerCase())
  const kept: string[] = []
  let from = 0
  for (const match of lower.matchAll(/<(script|style)[\s>]/g)) {
    if (match.index < from) continue
    kept.push(html.slice(from, match.index))
    const end = lower.indexOf(`</${match[1]}`, match.index)
    if (end < 0) return kept.join(' ')
    from = end
  }
  kept.push(html.slice(from))
  return kept.join(' ')
}

// Page source with its character codes decoded. Left alone, a code cuts an
// address short ("&#104;ello@" reads as "ello@") or sticks to it
// ("\\u003ehello@", "%20hello@"), and the wrong address still looks valid.
function unescapeSource(html: string): string {
  return html
    .replace(/&#0{0,6}(\d{2,3});/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/(?:&#x0{0,6}([0-9a-f]{2});|\\u00([0-9a-f]{2})|%([0-7][0-9a-f]))/gi, (_, a, b, c) =>
      String.fromCharCode(parseInt(a ?? b ?? c, 16)),
    )
    .replace(/\\[nrt]/g, ' ')
}

// Addresses in a page's HTML. Anything on the brand's own domain counts,
// wherever it is (links, structured data, scripts); other addresses only count
// in the page itself, since scripts are full of apps' placeholders.
export function extractPageEmails(html: string, brandDomain: string): string[] {
  const domain = withoutRegionSubdomain(brandDomain.toLowerCase())
  const visible = extractEmails(unescapeSource(withoutScripts(html)))
  const own = extractEmails(unescapeSource(html)).filter((e) => belongsToBrand(e.split('@')[1], domain))
  return [...new Set([...visible, ...own])]
}

function roleRank(localPart: string): number {
  const base = localPart.split('+')[0]
  const rank = ROLE_RANKS.findIndex((group) => group.includes(base))
  return rank === -1 ? ROLE_RANKS.length : rank
}

export function isRoleAddress(email: string): boolean {
  return roleRank(email.split('@')[0]) < ROLE_RANKS.length
}

function isBrandFreeMail(localPart: string, emailDomain: string, brandDomain: string): boolean {
  if (!FREE_MAIL_DOMAINS.has(emailDomain)) return false
  const label = siteLabel(brandDomain).replace(/[^a-z0-9]/g, '')
  const name = localPart.replace(/[^a-z0-9]/g, '')
  // "on" is inside "jason": a very short brand name has to match exactly.
  if (label.length < 4) return name === label
  return name.includes(label) || (name.length >= 6 && label.startsWith(name) && !isRoleAddress(`${name}@`))
}

function belongsToBrand(emailDomain: string, brandDomain: string): boolean {
  return emailDomain === brandDomain || emailDomain.endsWith(`.${brandDomain}`)
}

// Candidates worth validating, best first: role addresses before personal
// ones, on-domain before free-mail, and never blocked or foreign addresses.
export function rankContactEmails(candidates: string[], brandDomain: string): string[] {
  const domain = withoutRegionSubdomain(brandDomain.toLowerCase())
  const scored = [...new Set(candidates.map((c) => c.trim().toLowerCase()))]
    .filter((email) => emailSchema.safeParse(email).success)
    .flatMap((email, index) => {
      const [localPart, emailDomain] = email.split('@')
      if (BLOCKED_LOCAL_PARTS.has(localPart.split('+')[0])) return []
      const parts = localPart.split(/[._+-]/)
      if (parts.some((part) => WRONG_DESK_PARTS.has(part))) return []
      const onDomain = belongsToBrand(emailDomain, domain)
      if (!onDomain && !isBrandFreeMail(localPart, emailDomain, domain)) return []
      const abroad = parts.some((part) => COUNTRY_DESK.test(part)) ? 1 : 0
      return [{ email, abroad, rank: roleRank(localPart), offDomain: onDomain ? 0 : 1, index }]
    })
  scored.sort((a, b) => a.abroad - b.abroad || a.rank - b.rank || a.offDomain - b.offDomain || a.index - b.index)
  return scored.map((s) => s.email)
}

// For an address an athlete typed in: well-formed and not a mailbox nobody
// reads. (Any domain is fine — they may know the brand's real address.)
export function isUsableAthleteEmail(email: string): boolean {
  if (!emailSchema.safeParse(email).success) return false
  return !BLOCKED_LOCAL_PARTS.has(email.split('@')[0].split('+')[0])
}

// Pages linked from a brand's homepage that are likely to list a contact
// address, best first. Brands link their real contact page (often
// /pages/support or /pages/contact-us on Shopify), which guessing /contact
// misses. Same-site links only; images and other assets are skipped.
const CONTACT_LINK_RANKS: RegExp[] = [
  /contact|get in touch|email us/i,
  /partner|collab|ambassador|athlete|affiliate|influencer|sponsor|team/i,
  /press|media/i,
  /about|our story/i,
  /support|help|faq|customer/i,
]

export function contactPageLinks(homepageMarkdown: string, domain: string): string[] {
  const links = homepageMarkdown.matchAll(/\[([^\]]{0,80})\]\(([^)\s]+)\)/g)
  return rankContactLinks([...links].map(([, text, href]) => ({ text, href })), domain)
}

// The same, from a page's HTML.
export function htmlContactLinks(html: string, domain: string): string[] {
  const links: { text: string; href: string }[] = []
  for (const match of html.matchAll(/<a\s([^<>]{1,2000})>/gi)) {
    const href = /(?:^|\s)href\s?=\s?["']([^"']{1,500})["']/i.exec(match[1])?.[1]
    if (!href) continue
    const after = html.slice(match.index + match[0].length, match.index + match[0].length + 200)
    links.push({ href, text: after.split(/<\/a/i)[0].replace(/<[^<>]*>/g, ' ').slice(0, 80) })
  }
  return rankContactLinks(links, domain)
}

function rankContactLinks(links: { text: string; href: string }[], domain: string): string[] {
  const root = domain.toLowerCase()
  const ranked: { url: string; rank: number; index: number }[] = []
  let index = 0
  for (const { text, href } of links) {
    let url: URL
    try {
      url = new URL(href, `https://${root}`)
    } catch {
      continue
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (host !== root && !host.endsWith(`.${root}`)) continue
    if (/\.(?:png|jpe?g|gif|webp|svg|avif|css|js|pdf)$/i.test(url.pathname)) continue
    if (url.pathname.includes('/cdn/') || (host === root && url.pathname === '/')) continue
    const rank = CONTACT_LINK_RANKS.findIndex((re) => re.test(`${text} ${url.pathname}`))
    if (rank === -1) continue
    ranked.push({ url: `https://${host}${url.pathname}`, rank, index: index++ })
  }
  ranked.sort((a, b) => a.rank - b.rank || a.index - b.index)
  return [...new Set(ranked.map((r) => r.url))]
}

// Linked pages, then guessed ones, capped. Two places are kept for guesses so
// a homepage full of loosely related links can't crowd out /contact.
export function contactLinksFirst(linked: string[], guessed: string[], limit: number): string[] {
  const first = [...new Set(linked)].slice(0, limit - 2)
  return [...new Set([...first, ...guessed])].slice(0, limit)
}

export type MxResolver = (domain: string) => Promise<{ exchange: string }[]>

// Syntax + at least one MX record. DNS failures count as invalid.
export async function hasValidMx(email: string, resolveMx: MxResolver): Promise<boolean> {
  if (!emailSchema.safeParse(email).success) return false
  try {
    const records = await resolveMx(email.split('@')[1])
    return records.some((r) => r.exchange.length > 0)
  } catch {
    return false
  }
}

export interface ContactLookupDeps {
  // Plain text of the brand's contact/about pages (whatever loads), trying
  // `linkedPages` (from the homepage) before the usual guessed paths.
  fetchContactPages: (domain: string, linkedPages: string[]) => Promise<string[]>
  // HTML of the same pages read straight from the brand's site: free, and it
  // keeps the mailto links and footers the paid reader drops.
  fetchSitePages?: (domain: string, linkedPages: string[]) => Promise<string[]>
  resolveMx: MxResolver
}

export interface ContactLookupResult {
  email: string | null
  // Whether the paid reader was used (for cost visibility).
  fetchedPages: boolean
}

// The best validated address from the homepage extract and the brand's own
// pages; only if none of those validate is the paid reader used.
export async function findContactEmail(
  domain: string,
  initialCandidates: (string | null | undefined)[],
  deps: ContactLookupDeps,
  linkedPages: string[] = [],
): Promise<ContactLookupResult> {
  const mxCache = new Map<string, Promise<boolean>>()
  const validate = (email: string) => {
    const key = email.split('@')[1]
    if (!mxCache.has(key)) mxCache.set(key, hasValidMx(email, deps.resolveMx))
    return mxCache.get(key)!
  }
  const firstValid = async (candidates: string[]) => {
    for (const email of rankContactEmails(candidates, domain)) {
      if (await validate(email)) return email
    }
    return null
  }

  const direct = (await deps.fetchSitePages?.(domain, linkedPages)) ?? []
  const free = await firstValid([
    ...initialCandidates.filter((c): c is string => !!c),
    ...direct.flatMap((html) => extractPageEmails(html, domain)),
  ])
  if (free) return { email: free, fetchedPages: false }

  const pages = await deps.fetchContactPages(domain, linkedPages)
  const fromPages = await firstValid(pages.flatMap(extractEmails))
  return { email: fromPages, fetchedPages: true }
}

// Whether a brand's contact lookup is due: never checked, or checked long
// enough ago that its pages may have changed.
export function needsContactLookup(
  brand: { contact_email: string | null; contact_checked_at: string | null },
  now: Date,
): boolean {
  if (brand.contact_email) return false
  if (!brand.contact_checked_at) return true
  return now.getTime() - new Date(brand.contact_checked_at).getTime() >= CONTACT_RECHECK_MS
}
