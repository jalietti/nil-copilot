// Brand source URLs come from web research, so only http(s) ones become links.
export function safeSources(urls: string[]): { href: string; label: string }[] {
  const seen = new Set<string>()
  const result: { href: string; label: string }[] = []
  for (const raw of urls) {
    let url: URL
    try {
      url = new URL(raw)
    } catch {
      continue
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue
    if (seen.has(url.href)) continue
    seen.add(url.href)
    const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '')
    result.push({ href: url.href, label: `${url.host}${path}` })
  }
  return result
}
