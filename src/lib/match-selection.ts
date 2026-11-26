// Resolving the ?match= search param against the athlete's loaded matches.

// The id if it names a loaded match (first value of a repeated param), else null.
export function resolveMatchId(
  param: string | string[] | undefined,
  loadedIds: string[],
): string | null {
  const id = Array.isArray(param) ? param[0] : param
  return id && loadedIds.includes(id) ? id : null
}

// Where to land after dismissing `dismissedId`: the next match, else the
// previous one, else null (no matches left, or the id isn't in the list).
export function nextMatchId(ids: string[], dismissedId: string): string | null {
  const index = ids.indexOf(dismissedId)
  if (index === -1) return null
  return ids[index + 1] ?? ids[index - 1] ?? null
}
