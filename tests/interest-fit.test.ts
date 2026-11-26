import { describe, expect, it } from 'vitest'
import { interestFit, normalizeTag } from '@/lib/interest-fit'

const fit = (interest: string, categories: string[]) =>
  interestFit([interest], { categories })[0].fits

describe('normalizeTag', () => {
  it('treats slugs and phrases the same', () => {
    expect(normalizeTag('Ocean-Conservation')).toBe('ocean conservation')
    expect(normalizeTag('  reef_safe   sunscreen ')).toBe('reef safe sunscreen')
  })

  it('keeps letters and digits from any language', () => {
    expect(normalizeTag('Café Culture')).toBe('café culture')
  })
})

describe('interestFit', () => {
  it('matches an interest to a category slug', () => {
    expect(interestFit(['ocean conservation'], { categories: ['ocean-conservation'] })).toEqual([
      { interest: 'ocean conservation', fits: true },
    ])
  })

  it('matches a multi-word category inside a longer interest', () => {
    expect(fit('sustainable swimwear brands', ['sustainable-swimwear'])).toBe(true)
  })

  it('matches a multi-word interest inside a longer category', () => {
    expect(fit('open water', ['open-water-swimming'])).toBe(true)
  })

  it('does not let a generic single-word category match a longer interest', () => {
    expect(fit('mental health advocacy', ['health'])).toBe(false)
  })

  it('does not match a single-word interest to part of a category', () => {
    expect(fit('dogs', ['hot-dogs'])).toBe(false)
  })

  it('does not match partial words', () => {
    expect(fit('ocean con', ['ocean-conservation'])).toBe(false)
  })

  it('matches accented words', () => {
    expect(fit('Café culture', ['cafe-culture'])).toBe(false)
    expect(fit('Café culture', ['café-culture'])).toBe(true)
  })

  it('ignores any prose passed alongside, such as a negated fit reason', () => {
    const brand = { categories: ['dive-gear'], texts: ['A good fit, though not ocean-conservation focused'] }
    expect(interestFit(['ocean conservation'], brand)[0].fits).toBe(false)
  })

  it('keeps order, drops blanks and duplicates, and handles no interests', () => {
    const result = interestFit(['specialty coffee dogs', 'ocean conservation', '', 'Ocean Conservation'], {
      categories: ['ocean-conservation'],
    })
    expect(result).toEqual([
      { interest: 'specialty coffee dogs', fits: false },
      { interest: 'ocean conservation', fits: true },
    ])
    expect(interestFit([], { categories: ['x'] })).toEqual([])
  })
})
