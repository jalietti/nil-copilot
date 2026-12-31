import { describe, expect, it } from 'vitest'
import { displayFitReason, sharedCategoriesReason } from '@/lib/fit-reason'
import { buildOutreachPrompt } from '@/lib/draft-email'
import type { Brand, Interview, Profile } from '@/lib/supabase/types'

// What saved matches were stored with before they got a real reason.
const OLD_SENTENCE = 'Matched from the brand cache by your interest categories.'

const roaster = { name: 'Driftwood Coffee', categories: ['specialty-coffee', 'coastal-living'] }

describe('sharedCategoriesReason', () => {
  it('names the one category they share, in plain words', () => {
    expect(sharedCategoriesReason(roaster, ['climbing', 'specialty-coffee'])).toBe(
      'You and Driftwood Coffee share common ground: specialty coffee.',
    )
  })

  it("joins several, in the person's own order", () => {
    const brand = { name: 'Kelp & Co', categories: ['ocean-conservation', 'swimwear', 'surfing'] }
    expect(sharedCategoriesReason(brand, ['surfing', 'ocean-conservation'])).toBe(
      'You and Kelp & Co share common ground: surfing and ocean conservation.',
    )
    expect(sharedCategoriesReason(brand, ['surfing', 'swimwear', 'ocean-conservation'])).toBe(
      'You and Kelp & Co share common ground: surfing, swimwear and ocean conservation.',
    )
  })

  it('names three at most, and never the same one twice', () => {
    const tags = ['a-one', 'A One', 'b-two', 'c-three', 'd-four']
    expect(sharedCategoriesReason({ name: 'Reef', categories: tags }, tags)).toBe(
      'You and Reef share common ground: a one, b two and c three.',
    )
  })

  it('claims nothing when no category is shared, even a similar one', () => {
    expect(sharedCategoriesReason(roaster, ['coffee', 'climbing'])).toBeNull()
    expect(sharedCategoriesReason(roaster, [])).toBeNull()
  })
})

describe('displayFitReason', () => {
  it('keeps a reason written for this match', () => {
    expect(displayFitReason('They roast for early mornings.', roaster, ['specialty-coffee'])).toBe(
      'They roast for early mornings.',
    )
  })

  it.each([OLD_SENTENCE, '', '  '])('replaces %j with the shared categories', (stored) => {
    expect(displayFitReason(stored, roaster, ['specialty-coffee'])).toBe(
      'You and Driftwood Coffee share common ground: specialty coffee.',
    )
  })

  it('gives no reason when the interview has changed and nothing is shared now', () => {
    expect(displayFitReason(OLD_SENTENCE, roaster, ['climbing'])).toBeNull()
  })
})

describe('the outreach prompt', () => {
  const prompt = (categoryTags: string[]) =>
    buildOutreachPrompt({
      profile: { full_name: 'Maya', school: null, division: null, sport: null } as Profile,
      interview: {
        interests: ['coffee'],
        brands_used: [],
        category_tags: categoryTags,
        deal_preferences: { low: 'product_only', mid: 'product_only', high: 'payment_required' },
        voice_profile: null,
      } as unknown as Interview,
      brand: { ...roaster, domain: 'driftwood.test', description: null } as Brand,
      fitReason: OLD_SENTENCE,
    })

  it('pitches the shared categories instead of the old sentence', () => {
    expect(prompt(['specialty-coffee'])).toContain(
      'Why this brand fits this athlete: You and Driftwood Coffee share common ground: specialty coffee.',
    )
    expect(prompt(['specialty-coffee'])).not.toContain(OLD_SENTENCE)
  })

  it('leaves the line out when there is no reason to give', () => {
    expect(prompt(['climbing'])).not.toContain('Why this brand fits')
    expect(prompt(['climbing'])).not.toContain(OLD_SENTENCE)
  })
})
