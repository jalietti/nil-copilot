import { describe, expect, it } from 'vitest'
import { interestFit, normalizeTag, storedVerdicts, wantList } from '@/lib/interest-fit'

const fit = (interest: string, categories: string[]) =>
  interestFit([interest], { categories })[0].status === 'fits'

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
      { interest: 'ocean conservation', status: 'fits', proof: null },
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
    expect(interestFit(['ocean conservation'], brand)[0].status).toBe('unchecked')
  })

  it('keeps order, drops blanks and duplicates, and handles no interests', () => {
    const result = interestFit(['specialty coffee dogs', 'ocean conservation', '', 'Ocean Conservation'], {
      categories: ['ocean-conservation'],
    })
    expect(result).toEqual([
      { interest: 'specialty coffee dogs', status: 'unchecked', proof: null },
      { interest: 'ocean conservation', status: 'fits', proof: null },
    ])
    expect(interestFit([], { categories: ['x'] })).toEqual([])
  })
})

describe('interestFit with stored verdicts', () => {
  // The case that started this: the read said it fit, the word match didn't.
  const sendBars = { categories: ['protein-bars', 'organic-snacks', 'clean-nutrition'] }

  it('uses the verdict and its proof where word matching sees nothing', () => {
    const want = 'nontoxic/clean products'
    expect(interestFit([want], sendBars)[0].status).toBe('unchecked')
    expect(
      interestFit([want], sendBars, [{ want, verdict: 'fits', proof: 'no artificial ingredients' }]),
    ).toEqual([{ interest: want, status: 'fits', proof: 'no artificial ingredients' }])
  })

  it('believes the verdict over a word match', () => {
    const brand = { categories: ['clean-nutrition'] }
    const verdict = (v: 'not_mentioned' | 'conflicts') =>
      interestFit(['clean nutrition'], brand, [{ want: 'clean nutrition', verdict: v, proof: null }])[0].status
    expect(verdict('not_mentioned')).toBe('not_mentioned')
    expect(verdict('conflicts')).toBe('conflicts')
  })

  it('finds a verdict however the want is written, and leaves a newly added want unchecked', () => {
    const verdicts = [{ want: 'Women-Owned', verdict: 'fits' as const, proof: 'founded by two sisters' }]
    expect(interestFit(['women owned', 'vegan'], { categories: [] }, verdicts).map((f) => f.status)).toEqual([
      'fits',
      'unchecked',
    ])
  })
})

describe('storedVerdicts', () => {
  it('reads what was stored, and treats missing or malformed data as unchecked', () => {
    const verdicts = [{ want: 'vegan', verdict: 'fits', proof: '100% vegan' }]
    expect(storedVerdicts(verdicts)).toEqual(verdicts)
    expect(storedVerdicts(null)).toEqual([])
    expect(storedVerdicts([{ want: 'vegan', verdict: 'maybe' }])).toEqual([])
  })
})

describe('wantList', () => {
  it('joins values and industries, without blanks or repeats', () => {
    expect(wantList(['Women-owned', ' '], ['women owned', 'Specialty coffee '])).toEqual([
      'Women-owned',
      'Specialty coffee',
    ])
    expect(wantList(null, null)).toEqual([])
  })
})
