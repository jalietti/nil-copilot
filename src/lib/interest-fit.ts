import { z } from 'zod'

// How a brand measures up to each thing someone is looking for. A search
// judges each one against the brand's homepage and stores the verdict with
// their match. Anything never judged (older matches, already-saved brands, a
// want added since) falls back to comparing words with the brand's categories.
//
// That comparison: wants are free text ("ocean conservation") while categories
// are slugs ("ocean-conservation"), so both are normalized to lowercase words
// first. Only categories count: prose such as a fit reason names interests even
// in negations ("not ocean focused"). A single-word category or interest never
// matches inside a longer phrase ("health" is not "mental health advocacy",
// "dogs" is not "hot dogs"), so a "Fits" is never a guess. No match proves
// nothing, so it reads as unchecked, not as "not mentioned".

export const fitVerdictSchema = z.object({
  want: z.string(),
  verdict: z.enum(['fits', 'not_mentioned', 'conflicts']),
  // Words copied from the brand's page. Null for "not mentioned".
  proof: z.string().nullable(),
})

export type FitVerdict = z.infer<typeof fitVerdictSchema>

export type InterestFit = {
  interest: string
  status: FitVerdict['verdict'] | 'unchecked'
  proof: string | null
}

// brand_matches.fit_verdicts as stored. Unreadable means never judged.
export function storedVerdicts(value: unknown): FitVerdict[] {
  const parsed = z.array(fitVerdictSchema).safeParse(value)
  return parsed.success ? parsed.data : []
}

export function normalizeTag(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const wordCount = (phrase: string) => phrase.split(' ').length

// Whole-word containment: pad with spaces so "con" never matches "conservation".
export function contains(haystack: string, needle: string): boolean {
  return needle !== '' && ` ${haystack} `.includes(` ${needle} `)
}

function covers(category: string, tag: string): boolean {
  if (category === tag) return true
  if (wordCount(category) >= 2 && contains(tag, category)) return true
  return wordCount(tag) >= 2 && contains(category, tag)
}

// Everything someone is looking for in a brand, in their words, no repeats.
export function wantList(values: string[] | null, industries: string[] | null): string[] {
  const wants = new Map<string, string>()
  for (const want of [...(values ?? []), ...(industries ?? [])]) {
    const tag = normalizeTag(want)
    if (tag && !wants.has(tag)) wants.set(tag, want.trim())
  }
  return [...wants.values()]
}

export function interestFit(
  interests: string[],
  brand: { categories: string[] },
  verdicts: FitVerdict[] = [],
): InterestFit[] {
  const categories = brand.categories.map(normalizeTag).filter(Boolean)
  const judged = new Map(verdicts.map((v) => [normalizeTag(v.want), v]))
  return wantList(interests, null).map((interest) => {
    const tag = normalizeTag(interest)
    const found = judged.get(tag)
    if (found) return { interest, status: found.verdict, proof: found.proof }
    const fits = categories.some((c) => covers(c, tag))
    return { interest, status: fits ? 'fits' : 'unchecked', proof: null }
  })
}
