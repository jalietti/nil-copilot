// The site's public address, for links that must be absolute (sitemap, link
// previews). Vercel provides the production domain, custom or not, so moving to
// a new domain needs no change here.
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL
  return host ? `https://${host}` : 'http://localhost:3000'
}
