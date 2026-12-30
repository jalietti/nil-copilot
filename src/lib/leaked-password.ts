import { createHash } from 'node:crypto'
import { reportError } from './observability/sentry'

export const LEAKED_PASSWORD =
  'That password has turned up in a data leak on another site, so it’s one of the first people will guess. Pick a different one.'

// Checks Have I Been Pwned's list. Only the first five characters of the
// password's hash leave our server; it answers with every leaked hash that
// starts that way, and we compare here. Supabase has this built in, but only on
// its paid plan.
//
// If the service is down, people can still sign up: this is a nudge towards a
// better password, not what keeps accounts apart.
export async function isLeakedPassword(password: string): Promise<boolean> {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase()
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      // Pads the answer with fake rows (count 0), so its size gives nothing away.
      headers: { 'Add-Padding': 'true' },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const suffix = hash.slice(5)
    return (await res.text()).split('\n').some((line) => {
      const [leaked, count] = line.trim().split(':')
      return leaked === suffix && Number(count) > 0
    })
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'unknown'
    reportError(new Error(`Leaked-password check failed: ${reason}`), { area: 'leaked-password' })
    return false
  }
}
