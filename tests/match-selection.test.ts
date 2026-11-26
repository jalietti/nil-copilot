import { describe, expect, it } from 'vitest'
import { nextMatchId, resolveMatchId } from '@/lib/match-selection'

const ids = ['a', 'b', 'c']

describe('resolveMatchId', () => {
  it('returns a loaded id', () => expect(resolveMatchId('b', ids)).toBe('b'))
  it('uses the first value of a repeated param', () => expect(resolveMatchId(['c', 'a'], ids)).toBe('c'))
  it('returns null for unknown, dismissed or missing ids', () => {
    expect(resolveMatchId('zzz', ids)).toBeNull()
    expect(resolveMatchId(undefined, ids)).toBeNull()
    expect(resolveMatchId([], ids)).toBeNull()
    expect(resolveMatchId('', ids)).toBeNull()
  })
})

describe('nextMatchId', () => {
  it('picks the match after the dismissed one', () => expect(nextMatchId(ids, 'a')).toBe('b'))
  it('falls back to the previous match at the end', () => expect(nextMatchId(ids, 'c')).toBe('b'))
  it('returns null when nothing is left', () => expect(nextMatchId(['a'], 'a')).toBeNull())
  it('returns null for an unknown id', () => expect(nextMatchId(ids, 'zzz')).toBeNull())
})
