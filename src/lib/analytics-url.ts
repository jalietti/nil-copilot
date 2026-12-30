const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

// "/deals/3f2c…" → "/deals/[id]": page counts never say whose deal it was.
export function analyticsPath(path: string): string {
  return path.replace(UUID, '[id]')
}

export function analyticsUrl(url: string): string {
  const { origin, pathname } = new URL(url)
  return origin + analyticsPath(pathname)
}
