// The fallback mark for a brand with no stored logo: its initials on a deep
// color picked from the brand's domain. Deterministic, so a brand looks the
// same on every screen and every visit. Every color passes 4.5:1 with white.

export const BRAND_MARK_COLORS = [
  '#1f3a5f',
  '#14646c',
  '#2f5d46',
  '#4e3426',
  '#2443a0',
  '#5b3a6b',
  '#7a3b2e',
  '#6b4a1f',
] as const

export type BrandMarkColor = (typeof BRAND_MARK_COLORS)[number]

export function brandInitials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter((word) => /^[a-z0-9]/i.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
  return letters || '?'
}

// FNV-1a: a tiny, stable string hash. Good spread for short keys like domains.
function hash(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function brandMarkColor(key: string): BrandMarkColor {
  return BRAND_MARK_COLORS[hash(key) % BRAND_MARK_COLORS.length]
}
