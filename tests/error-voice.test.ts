import { describe, expect, it } from 'vitest'
import { authErrorMessage } from '@/lib/auth-errors'
import { ACTION_FAILED, NOT_SAVED } from '@/lib/action-errors'
import { discoveryBlockMessage, SEARCH_NOT_STARTED, type DiscoveryBlockReason } from '@/lib/discovery-guard'
import { CHECK_FAILED, GLOBAL_CAP_MESSAGES, USAGE_CAP_MESSAGES } from '@/lib/usage-guard'

// docs/DESIGN.md, "Voice: a coach".
const REASONS: DiscoveryBlockReason[] = ['in_progress', 'daily_cap', 'focused_cap', 'too_many_attempts']

describe('error messages', () => {
  it('never use our internal words', () => {
    const all = [
      ...REASONS.flatMap((r) => [discoveryBlockMessage(r, { unsentMatch: true }), discoveryBlockMessage(r, {})]),
      ...Object.values(USAGE_CAP_MESSAGES),
      ...Object.values(GLOBAL_CAP_MESSAGES),
      SEARCH_NOT_STARTED,
      CHECK_FAILED,
      ACTION_FAILED,
      NOT_SAVED,
    ]
    for (const message of all) expect(message).not.toMatch(/\bruns\b|\ba run\b|discovery|enqueue|usage/i)
  })

  it('only send someone to a match when one is still waiting for an email', () => {
    for (const reason of ['daily_cap', 'focused_cap', 'too_many_attempts'] as const) {
      expect(discoveryBlockMessage(reason, { unsentMatch: true })).toMatch(/best match/)
      expect(discoveryBlockMessage(reason, {})).not.toMatch(/match/)
    }
  })

  it('point to a regular search when only the focused ones are used up', () => {
    expect(discoveryBlockMessage('focused_cap', { regularSearchLeft: true })).toMatch(/regular search/)
    expect(discoveryBlockMessage('focused_cap', {})).not.toMatch(/regular search/)
  })

  it('never blame someone’s answers for a problem on our side', () => {
    expect(discoveryBlockMessage('too_many_attempts', {})).not.toMatch(/specific/)
  })

  it('warn that interview answers are not saved when a limit stops the save', () => {
    expect(USAGE_CAP_MESSAGES.interview).toMatch(/isn’t saved/)
    expect(GLOBAL_CAP_MESSAGES.interview).toMatch(/aren’t saved/)
  })
})

describe('authErrorMessage', () => {
  it('gives a way forward for a wrong password without saying which part was wrong', () => {
    const message = authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })
    expect(message).toBe('That email and password don’t match. Check both, or reset your password.')
  })

  it('keeps Supabase’s wording for anything it has no better words for', () => {
    expect(authErrorMessage({ code: 'something_else', message: 'Their words' })).toBe('Their words')
  })
})
