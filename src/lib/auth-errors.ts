const TOO_MANY_TRIES = 'Too many tries. Wait a few minutes, then try again.'
export const CAPTCHA_FAILED = 'The bot check didn’t go through. Give it a second and try again.'

// For the six-digit code from an authenticator app.
export function codeErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === 'mfa_verification_failed') {
    return 'That code didn’t match. Codes change every 30 seconds, so try the newest one.'
  }
  if (error.code === 'over_request_rate_limit') return TOO_MANY_TRIES
  return 'We couldn’t check that code. Give it a minute, then enter the newest one.'
}

// Supabase's own wording is used for anything not listed here.
export function authErrorMessage(error: { code?: string; message: string }): string {
  switch (error.code) {
    case 'captcha_failed':
      return CAPTCHA_FAILED
    // Never says which of the two was wrong: that would reveal who has an account.
    case 'invalid_credentials':
      return 'That email and password don’t match. Check both, or reset your password.'
    case 'same_password':
      return 'That’s already your password. Pick a new one.'
    case 'over_request_rate_limit':
      return TOO_MANY_TRIES
    default:
      return error.message
  }
}
