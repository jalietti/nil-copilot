// Domain-name rules shared by brand discovery and contact finding.

// Second-level suffixes where the registrable domain has three labels
// (vivolife.co.uk, not co.uk).
const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'org.nz',
  'co.za', 'com.br', 'com.mx', 'co.jp', 'co.kr', 'com.sg', 'com.hk', 'co.in', 'co.il', 'com.tr',
])

// Country endings brands use for one market. Endings used as generic names
// (.co, .io, .me, .cc, .tv) are left out.
const COUNTRY_SUFFIXES = new Set([
  'au', 'at', 'be', 'br', 'ca', 'ch', 'cn', 'de', 'dk', 'es', 'eu', 'fi', 'fr', 'ie', 'in', 'it',
  'jp', 'kr', 'mx', 'nl', 'no', 'nz', 'pl', 'pt', 'se', 'sg', 'uk', 'za',
])

const REGION_SUBDOMAIN = /^(?:us|usa|uk|gb|eu|au|nz|ca|de|fr|es|it|nl|jp|int|intl|global)\./

export function rootDomain(domain: string): string {
  const labels = domain.split('.')
  const lastTwo = labels.slice(-2).join('.')
  return MULTI_PART_SUFFIXES.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo
}

// The brand part of a domain: "ridgeline" for shop.ridgeline.com.au.
export function siteLabel(domain: string): string {
  return rootDomain(domain).split('.')[0]
}

export function isRegionalSite(domain: string): boolean {
  return COUNTRY_SUFFIXES.has(domain.slice(domain.lastIndexOf('.') + 1))
}

// Where a country site's main site would be: brand.com.au -> brand.com. Only a
// guess: brand.com can belong to someone else (see resolveMainSite).
export function mainSiteDomain(domain: string): string {
  return isRegionalSite(domain) ? `${siteLabel(domain)}.com` : domain
}

// us.brand.com -> brand.com, whose mailboxes serve every storefront.
export function withoutRegionSubdomain(domain: string): string {
  return domain.split('.').length > 2 && rootDomain(domain) !== domain
    ? domain.replace(REGION_SUBDOMAIN, '')
    : domain
}
