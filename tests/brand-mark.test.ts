import { describe, expect, it } from 'vitest'
import { BRAND_MARK_COLORS, brandInitials, brandMarkColor } from '@/lib/brand-mark'

describe('brandInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(brandInitials('Glass Reef')).toBe('GR')
  })

  it('skips words that start with punctuation', () => {
    expect(brandInitials('Kelp & Co')).toBe('KC')
  })

  it('uses one letter for a one-word name', () => {
    expect(brandInitials('patagonia')).toBe('P')
  })

  it('falls back to a question mark when nothing usable is left', () => {
    expect(brandInitials('  & ')).toBe('?')
  })
})

describe('brandMarkColor', () => {
  it('always gives the same brand the same color', () => {
    expect(brandMarkColor('glassreef.test')).toBe(brandMarkColor('glassreef.test'))
  })

  it('only returns colors from the palette', () => {
    for (const key of ['a.test', 'kelpandco.test', 'ridgelineswim.test', '']) {
      expect(BRAND_MARK_COLORS).toContain(brandMarkColor(key))
    }
  })

  // White initials sit on every palette color, so each must pass WCAG AA (4.5:1).
  it('keeps white initials readable on every palette color', () => {
    const channel = (hex: string, i: number) => {
      const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    const luminance = (hex: string) =>
      0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2)
    for (const color of BRAND_MARK_COLORS) {
      expect(1.05 / (luminance(color) + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('spreads different brands across the palette', () => {
    const keys = Array.from({ length: 40 }, (_, i) => `brand-${i}.test`)
    const used = new Set(keys.map(brandMarkColor))
    expect(used.size).toBeGreaterThan(BRAND_MARK_COLORS.length / 2)
  })
})
