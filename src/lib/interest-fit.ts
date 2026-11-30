// Which of an athlete's interests a brand's categories cover. Interests are free
// text ("ocean conservation") while categories are slugs ("ocean-conservation"),
// so both sides are normalized to lowercase words first. Only categories count:
// prose such as a fit reason names interests even in negations ("not ocean
// focused"). A single-word category or interest never matches inside a longer
// phrase ("health" is not "mental health advocacy", "dogs" is not "hot dogs"),
// so "Not mentioned" is conservative and a "Fits" is never a guess.

export type InterestFit = { interest: string; fits: boolean }

export function normalizeTag(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const wordCount = (phrase: string) => phrase.split(' ').length

// Whole-word containment: pad with spaces so "con" never matches "conservation".
function contains(haystack: string, needle: string): boolean {
  return needle !== '' && ` ${haystack} `.includes(` ${needle} `)
}

function covers(category: string, tag: string): boolean {
  if (category === tag) return true
  if (wordCount(category) >= 2 && contains(tag, category)) return true
  return wordCount(tag) >= 2 && contains(category, tag)
}

export function interestFit(interests: string[], brand: { categories: string[] }): InterestFit[] {
  const categories = brand.categories.map(normalizeTag).filter(Boolean)
  const seen = new Set<string>()
  const result: InterestFit[] = []

  for (const interest of interests) {
    const tag = normalizeTag(interest)
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    result.push({ interest: interest.trim(), fits: categories.some((c) => covers(c, tag)) })
  }
  return result
}
