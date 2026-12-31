import { normalizeTag } from './interest-fit'
import type { Brand } from './supabase/types'

// The reason a brand suits someone, when no AI evaluation wrote one: matches
// from already-saved brands are made on shared categories alone, so that's all
// the reason may claim.

type ReasonBrand = Pick<Brand, 'name' | 'categories'>

const MAX_CATEGORIES = 3

// en-GB: "a, b and c", without the comma before "and", like the rest of the app.
const list = new Intl.ListFormat('en-GB')

// Null when they share no category. Reads the same whether a tag is a noun
// ("specialty coffee") or a quality ("women owned").
export function sharedCategoriesReason(brand: ReasonBrand, categoryTags: string[]): string | null {
  const brandCategories = new Set(brand.categories.map(normalizeTag))
  const shared = [...new Set(categoryTags.map(normalizeTag))]
    .filter((tag) => tag && brandCategories.has(tag))
    .slice(0, MAX_CATEGORIES)
  if (shared.length === 0) return null
  return `You and ${brand.name} share common ground: ${list.format(shared)}.`
}

// Saved on matches made up to the end of 2026. Those rows are left as they are, so
// every reader of brand_matches.fit_reason must go through displayFitReason.
const OLD_PLACEHOLDER = 'Matched from the brand cache by your interest categories.'

// The stored reason, or one from the shared categories if none was written.
// Null (they may have changed their interview since) means show no reason.
export function displayFitReason(
  stored: string,
  brand: ReasonBrand,
  categoryTags: string[],
): string | null {
  const reason = stored.trim()
  if (reason && reason !== OLD_PLACEHOLDER) return reason
  return sharedCategoriesReason(brand, categoryTags)
}
