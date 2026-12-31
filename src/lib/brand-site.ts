import { contactLinksFirst, htmlContactLinks } from './contact-email'
import { defaultLogoFetchDeps, guardedFetch } from './brand-logo'
import { isRegionalSite, mainSiteDomain, rootDomain } from './domains'

// Reading a brand's own pages directly. The search vendor returns pages as
// text and drops many mailto links and footers, so brands that publish an
// address looked like they had none. These reads are free, and every one goes
// through guardedFetch (https only, no private hosts, time and size caps).
// A site that refuses us is left alone. Server-only.

export type FetchHtml = (url: string) => Promise<{ url: string; html: string } | null>

// Store pages run to a megabyte or two, and the footer is at the end.
const PAGE_MAX_BYTES = 2_500_000
const SITE_DEADLINE_MS = 15_000
const MAX_SITE_PAGES = 7
const CONTACT_PATHS = [
  '/contact',
  '/pages/contact',
  '/pages/contact-us',
  '/policies/contact-information', // every Shopify store's legal contact page
  '/contact-us',
]

// Null for anything that doesn't load: most guessed paths don't exist, so a
// miss is an expected answer here, not an error.
export function htmlFetcher(deadline: AbortSignal = AbortSignal.timeout(SITE_DEADLINE_MS)): FetchHtml {
  return async (url) => {
    try {
      const page = await guardedFetch(url, defaultLogoFetchDeps, {
        maxBytes: PAGE_MAX_BYTES,
        truncate: true,
        accept: 'text/html',
        deadline,
      })
      if (!/^\s*(?:text\/html|application\/xhtml\+xml)/i.test(page.contentType)) return null
      return { url: page.url, html: new TextDecoder().decode(page.bytes) }
    } catch {
      return null
    }
  }
}

function isOnSite(url: string, domain: string): boolean {
  return rootDomain(new URL(url).hostname.toLowerCase()) === rootDomain(domain)
}

// HTML of the homepage and the pages most likely to list a contact address.
export async function fetchSitePages(
  domain: string,
  linkedPages: string[],
  fetchHtml: FetchHtml = htmlFetcher(),
): Promise<string[]> {
  // Some sites only answer on www.
  const home = (await fetchHtml(`https://${domain}/`)) ?? (await fetchHtml(`https://www.${domain}/`))
  if (!home || !isOnSite(home.url, domain)) return []
  // Ask for the rest on the host that answered.
  const host = new URL(home.url).hostname
  const onHost = (url: string) => url.replace(`https://${domain}/`, `https://${host}/`)
  const urls = contactLinksFirst(
    [...htmlContactLinks(home.html, domain), ...linkedPages],
    CONTACT_PATHS.map((path) => `https://${domain}${path}`),
    MAX_SITE_PAGES,
  )
  const pages = await Promise.all(urls.map((url) => fetchHtml(onHost(url))))
  return [home, ...pages.filter((page) => page !== null && isOnSite(page.url, domain))].map((page) => page!.html)
}

function mentionsHost(html: string, host: string): boolean {
  const escaped = host.replace(/[.]/g, '\\.')
  return new RegExp(`(?:^|[^a-z0-9.@-])(?:www\\.)?${escaped}(?![a-z0-9-]|\\.[a-z0-9])`, 'i').test(html)
}

// A brand's main site when all we found is a country site (brand.com.au).
// Only accepted when one of the two sites names the other: brand.com can
// belong to a different company, and a wrong brand is worse than a far one.
export async function resolveMainSite(domain: string, fetchHtml: FetchHtml = htmlFetcher()): Promise<string> {
  if (!isRegionalSite(domain)) return domain
  const regional = rootDomain(domain)
  const main = mainSiteDomain(domain)
  const [regionalPage, mainPage] = await Promise.all([
    fetchHtml(`https://${domain}/`),
    fetchHtml(`https://${main}/`),
  ])
  if (!mainPage || !isOnSite(mainPage.url, main)) return domain
  const linked =
    mentionsHost(mainPage.html, regional) || (regionalPage !== null && mentionsHost(regionalPage.html, main))
  return linked ? main : domain
}
