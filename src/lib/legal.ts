// One place for the facts the Privacy Policy, Terms, and consent share.
// Bump LEGAL_VERSION (and the seed's copy) whenever either document changes
// materially: signup records which version someone agreed to, and anyone on an
// older one is asked again before they carry on (/agree).

export const LEGAL_NAME = 'Rookie Pitch'
export const LEGAL_CONTACT_EMAIL = 'nilcopilot.team@gmail.com'
export const LEGAL_VERSION = '2026-12-30'
export const LEGAL_UPDATED_LABEL = 'December 30, 2026'
export const MINIMUM_AGE = 18

export function hasAgreedToTerms(user: { user_metadata?: Record<string, unknown> }): boolean {
  return user.user_metadata?.terms_version === LEGAL_VERSION
}
