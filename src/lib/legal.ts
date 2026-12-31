// One place for the facts the Privacy Policy, Terms, and consent share.
// Bump LEGAL_VERSION (and the seed's copy) whenever either document changes
// materially: signup records which version someone agreed to, and anyone on an
// older one is asked again before they carry on (/agree).

export const LEGAL_NAME = 'Rookie Pitch'
// Rookie Pitch isn't a company, so the agreement is with the person who runs it.
// Replace this if a company takes over, and bump LEGAL_VERSION.
export const LEGAL_OPERATOR = 'Jason Alietti'
export const LEGAL_CONTACT_EMAIL = 'nilcopilot.team@gmail.com'
export const LEGAL_VERSION = '2026-12-31'
export const LEGAL_UPDATED_LABEL = 'December 31, 2026'
export const MINIMUM_AGE = 18

export function hasAgreedToTerms(user: { user_metadata?: Record<string, unknown> }): boolean {
  return user.user_metadata?.terms_version === LEGAL_VERSION
}
