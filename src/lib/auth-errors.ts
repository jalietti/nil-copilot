export const CAPTCHA_FAILED = 'The bot check didn’t go through. Give it a second and try again.'

// For the six-digit code from an authenticator app.
export function codeErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === 'mfa_verification_failed') {
    return 'That code didn’t match. Codes change every 30 seconds, so try the newest one.'
  }
  if (error.code === 'over_request_rate_limit') return 'Too many tries. Wait a few minutes, then try again.'
  return 'Couldn’t check that code just now — try again in a minute.'
}

// Supabase's own wording is fine for most sign-in problems, not for this one.
export function authErrorMessage(error: { code?: string; message: string }): string {
  return error.code === 'captcha_failed' ? CAPTCHA_FAILED : error.message
}
