import { describe, expect, it, vi } from 'vitest'
import { fetchSitePages, resolveMainSite, type FetchHtml } from '@/lib/brand-site'
import { extractPageEmails, findContactEmail, htmlContactLinks, rankContactEmails } from '@/lib/contact-email'
import { pickBrandDomain, planBrandCandidates } from '@/lib/discovery'

const site =
  (pages: Record<string, string>, finalUrl: (url: string) => string = (u) => u): FetchHtml =>
  async (url) =>
    url in pages ? { url: finalUrl(url), html: pages[url] } : null

const hit = (url: string) => ({ title: 't', url, content: 'c', score: 0.5 })

describe('choosing the main site over a regional one', () => {
  it('prefers the main site when search lists the regional one first', () => {
    const results = [hit('https://ridgeline.com.au/'), hit('https://www.ridgeline.com/')]
    expect(pickBrandDomain('Ridgeline', results)).toBe('ridgeline.com')
  })

  it('keeps the regional site when nothing better was found', () => {
    const results = [hit('https://ridgeline.com.au/'), hit('https://ridgelinefans.com/')]
    expect(pickBrandDomain('Ridgeline', results)).toBe('ridgeline.com.au')
  })

  it('prefers the main site among the links on a source page', () => {
    const plan = planBrandCandidates([{ name: 'Ridgeline', url_in_page: 'https://ridgeline.com.au/x' }], {
      pageDomains: ['ridgeline.com.au', 'ridgeline.com'],
      knownDomains: [],
      limit: 3,
      maxLookups: 3,
    })
    expect(plan.resolved.map((c) => c.domain)).toEqual(['ridgeline.com'])
  })
})

describe('resolveMainSite', () => {
  const AU = 'https://ridgeline.com.au/'
  const COM = 'https://ridgeline.com/'

  it('moves to the .com when the regional site links to it', async () => {
    const fetchHtml = site({ [AU]: '<a href="https://www.ridgeline.com/">US</a>', [COM]: '<p>Hi</p>' })
    expect(await resolveMainSite('ridgeline.com.au', fetchHtml)).toBe('ridgeline.com')
  })

  it('moves to the .com when the .com links to the regional site', async () => {
    const fetchHtml = site({ [AU]: '<p>Hi</p>', [COM]: '<a href="https://ridgeline.com.au">AU</a>' })
    expect(await resolveMainSite('ridgeline.com.au', fetchHtml)).toBe('ridgeline.com')
  })

  it('stays put when neither site names the other: it may be a different company', async () => {
    const fetchHtml = site({ [AU]: 'https://notridgeline.com/ https://ridgeline.community/', [COM]: '<p>Hi</p>' })
    expect(await resolveMainSite('ridgeline.com.au', fetchHtml)).toBe('ridgeline.com.au')
  })

  it('stays put when the .com does not load, or sends visitors elsewhere', async () => {
    const linked = '<a href="https://ridgeline.com/">US</a>'
    expect(await resolveMainSite('ridgeline.com.au', site({ [AU]: linked }))).toBe('ridgeline.com.au')
    const redirected = site({ [AU]: linked, [COM]: linked }, () => 'https://parked.example/')
    expect(await resolveMainSite('ridgeline.com.au', redirected)).toBe('ridgeline.com.au')
  })

  it('never fetches for a site that is not regional', async () => {
    const fetchHtml = vi.fn()
    expect(await resolveMainSite('ridgeline.com', fetchHtml)).toBe('ridgeline.com')
    expect(fetchHtml).not.toHaveBeenCalled()
  })
})

describe('extractPageEmails', () => {
  it('finds mailto links and structured data that a text-only reader drops', () => {
    const html =
      '<a href="mailto:%20hello@ridgeline.com?subject=Hi"><svg/></a>' +
      '<script type="application/ld+json">{"email":"partners@ridgeline.com"}</script>'
    expect(extractPageEmails(html, 'ridgeline.com')).toEqual(['hello@ridgeline.com', 'partners@ridgeline.com'])
  })

  it('reads addresses next to JavaScript escapes without swallowing them', () => {
    const html = '<script>x="\\nhello@ridgeline.com\\u003cbr\\u003eteam@ridgeline.com"</script>'
    expect(extractPageEmails(html, 'ridgeline.com')).toEqual(['hello@ridgeline.com', 'team@ridgeline.com'])
  })

  it("ignores other people's addresses inside scripts, such as an app's placeholder", () => {
    const html = '<script>{"placeholder":"jane@gmail.com"}</script><p>ridgeline@gmail.com</p>'
    expect(extractPageEmails(html, 'ridgeline.com')).toEqual(['ridgeline@gmail.com'])
  })

  it('stays fast on a hostile page', () => {
    const start = performance.now()
    for (const chunk of ['a', ' ', '<a ', '<script', 'a@a.', '[at', '<a href="x">']) {
      const html = chunk.repeat(Math.floor(1_000_000 / chunk.length))
      extractPageEmails(html, 'ridgeline.com')
      htmlContactLinks(html, 'ridgeline.com')
    }
    expect(performance.now() - start).toBeLessThan(5000)
  })
})

describe('htmlContactLinks', () => {
  it('keeps help-centre subdomains and ranks contact, then partnerships', () => {
    const html =
      '<a class="x" href="/pages/ambassadors"><b>Ambassadors</b></a>' +
      '<a href="https://help.ridgeline.com/">Contact us</a>' +
      '<a href="https://other.com/contact">Contact</a><a href="/">About</a>'
    expect(htmlContactLinks(html, 'ridgeline.com')).toEqual([
      'https://help.ridgeline.com/',
      'https://ridgeline.com/pages/ambassadors',
    ])
  })
})

describe('rankContactEmails on real-world mailboxes', () => {
  it('skips desks that cannot help with a partnership', () => {
    const found = ['group.support@ridgeline.com', 'privacy-requests@ridgeline.com', 'rgpd@ridgeline.com', 'crew@ridgeline.com']
    expect(rankContactEmails(found, 'ridgeline.com')).toEqual(['crew@ridgeline.com'])
  })

  it("puts another country's desk last", () => {
    expect(rankContactEmails(['uk@ridgeline.com', 'crew@ridgeline.com'], 'ridgeline.com')).toEqual([
      'crew@ridgeline.com',
      'uk@ridgeline.com',
    ])
  })

  it('accepts the main domain for a regional storefront', () => {
    expect(rankContactEmails(['support@ridgeline.com'], 'us.ridgeline.com')).toEqual(['support@ridgeline.com'])
    expect(rankContactEmails(['support@myshopify.com'], 'ridgeline.myshopify.com')).toEqual([])
  })
})

describe('fetchSitePages', () => {
  it('reads the homepage and the contact pages it links to, dropping pages on other sites', async () => {
    const fetchHtml = vi.fn(
      site(
        {
          'https://ridgeline.com/': '<a href="/pages/partners">Partner with us</a>',
          'https://ridgeline.com/pages/partners': 'partners@ridgeline.com',
          'https://ridgeline.com/contact': 'info@parked.example',
        },
        (url) => (url.endsWith('/contact') ? 'https://parked.example/' : url),
      ),
    )
    const pages = await fetchSitePages('ridgeline.com', [], fetchHtml)
    expect(pages.join(' ')).toContain('partners@ridgeline.com')
    expect(pages.join(' ')).not.toContain('parked')
    expect(fetchHtml.mock.calls.length).toBeLessThanOrEqual(8)
  })

  it('returns nothing when the site refuses the homepage, and asks only for its www. address', async () => {
    const fetchHtml = vi.fn(async () => null)
    expect(await fetchSitePages('ridgeline.com', [], fetchHtml)).toEqual([])
    expect(fetchHtml).toHaveBeenCalledTimes(2)
  })
})

describe('fetchSitePages on a www-only site', () => {
  it('asks for every page on the host that answered', async () => {
    const pages = await fetchSitePages(
      'ridgeline.com',
      [],
      site({ 'https://www.ridgeline.com/': '<p>Hi</p>', 'https://www.ridgeline.com/contact': 'hi@ridgeline.com' }),
    )
    expect(pages).toEqual(['<p>Hi</p>', 'hi@ridgeline.com'])
  })
})

describe('findContactEmail with direct page reads', () => {
  const resolveMx = async () => [{ exchange: 'mx.ridgeline.com' }]

  it('takes the best address across every page, without the paid reader', async () => {
    const fetchContactPages = vi.fn()
    const result = await findContactEmail('ridgeline.com', ['support@ridgeline.com'], {
      fetchContactPages,
      fetchSitePages: async () => ['<a href="mailto:partners@ridgeline.com">x</a>'],
      resolveMx,
    })
    expect(result).toEqual({ email: 'partners@ridgeline.com', fetchedPages: false })
    expect(fetchContactPages).not.toHaveBeenCalled()
  })

  it('falls back to the paid reader when the site shows nothing', async () => {
    const result = await findContactEmail('ridgeline.com', [], {
      fetchContactPages: async () => ['hello@ridgeline.com'],
      fetchSitePages: async () => [],
      resolveMx,
    })
    expect(result).toEqual({ email: 'hello@ridgeline.com', fetchedPages: true })
  })
})
