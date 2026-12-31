// What a signed-out visitor may open. Everything else goes to the login page,
// so a new page is private until it's listed here.
const EXACT = new Set([
  '/',
  '/sample-report',
  '/privacy',
  '/terms',
  '/accessibility',
  '/robots.txt',
  '/sitemap.xml',
  '/.well-known/security.txt',
])

const PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/auth',
  // API routes authenticate themselves (Inngest verifies its own signing key).
  // Sending them to an HTML login page would cut Inngest off.
  '/api',
  // The link-preview image; Next adds a suffix to its name.
  '/opengraph-image',
]

export function isPublicPath(pathname: string): boolean {
  return EXACT.has(pathname) || PREFIXES.some((prefix) => pathname.startsWith(prefix))
}
