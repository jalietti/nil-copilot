export const CAPTCHA_FAILED = 'The bot check didn’t go through. Give it a second and try again.'

// Supabase's own wording is fine for most sign-in problems, not for this one.
export function authErrorMessage(error: { code?: string; message: string }): string {
  return error.code === 'captcha_failed' ? CAPTCHA_FAILED : error.message
}
