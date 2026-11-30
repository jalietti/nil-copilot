import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthenticationError, InternalServerError } from '@anthropic-ai/sdk'
import { AuthApiError } from '@supabase/supabase-js'

const captureException = vi.fn()
const isInitialized = vi.fn()
vi.mock('@sentry/nextjs', () => ({ captureException, isInitialized }))

const { reportError } = await import('@/lib/observability/sentry')

const invalidKey = () =>
  new AuthenticationError(
    401,
    { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
    undefined,
    new Headers(),
  )

describe('reportError', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    captureException.mockClear()
    isInitialized.mockReturnValue(true)
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => consoleError.mockRestore())

  it('sends the error to Sentry with its tags', () => {
    const error = new Error('boom')

    reportError(error, { action: 'saveBrandReply' })

    expect(captureException).toHaveBeenCalledWith(error, { tags: { action: 'saveBrandReply' } })
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('logs to the server console when Sentry is off, so local failures are visible', () => {
    isInitialized.mockReturnValue(false)
    const error = new Error('boom')

    reportError(error, { action: 'generateOutreachDraft' })

    expect(consoleError).toHaveBeenCalledWith(error, { action: 'generateOutreachDraft' })
  })

  it('flags a rejected provider key as fatal, with a tag an alert rule can match', () => {
    const error = invalidKey()

    reportError(error, { action: 'generateOutreachDraft' })

    expect(captureException).toHaveBeenCalledWith(error, {
      level: 'fatal',
      tags: { action: 'generateOutreachDraft', failure: 'provider_auth' },
      fingerprint: ['provider_auth', 'anthropic'],
    })
  })

  it('still logs a rejected key to the console when Sentry is off', () => {
    isInitialized.mockReturnValue(false)
    const error = invalidKey()

    reportError(error, { action: 'generateOutreachDraft' })

    expect(consoleError).toHaveBeenCalledWith(error, { action: 'generateOutreachDraft' })
  })

  it('does not flag an athlete session 401 (Supabase auth) as a rejected key', () => {
    const error = new AuthApiError('JWT expired', 401, 'bad_jwt')

    reportError(error, { action: 'saveBrandReply' })

    expect(captureException).toHaveBeenCalledWith(error, { tags: { action: 'saveBrandReply' } })
  })

  it('leaves other provider errors at the default level', () => {
    const error = new InternalServerError(500, undefined, 'overloaded', new Headers())

    reportError(error, { action: 'generateOutreachDraft' })

    expect(captureException).toHaveBeenCalledWith(error, { tags: { action: 'generateOutreachDraft' } })
  })
})
