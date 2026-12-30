// Two-step login. Supabase hands out a session after the password alone and
// marks it "aal1"; entering the authenticator code raises it to "aal2". The
// database hides everything until then (0019). This is the app's side of it:
// where to send people, and a guard for code that uses the service role.

interface FactorOwner {
  factors?: { status: string }[]
}

// `user` must come from auth.getUser(), which asks Supabase: the copy of the
// user kept in the cookie can be edited. `accessToken` is the token that call
// just checked, so reading its claims without verifying it again is safe.
export function needsSecondStep(user: FactorOwner, accessToken: string | undefined): boolean {
  if (!user.factors?.some((factor) => factor.status === 'verified')) return false
  return readAal(accessToken) !== 'aal2'
}

function readAal(accessToken: string | undefined): unknown {
  try {
    const payload = accessToken!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).aal
  } catch {
    // Unreadable counts as "not done", so a surprise asks for a code.
    return null
  }
}

export const VERIFY_PATH = '/verify'

export function verifyPath(pathname: string, search: string): string {
  return `${VERIFY_PATH}?next=${encodeURIComponent(pathname + search)}`
}
