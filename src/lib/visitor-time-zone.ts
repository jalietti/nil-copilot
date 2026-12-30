// Dates render on the server (UTC on Vercel), which would show tomorrow's date
// to a US visitor every evening. Vercel sends the visitor's time zone, guessed
// from their IP address; it's used for this request and never stored.
const FALLBACK = 'America/Los_Angeles'

export function visitorTimeZone(headers: { get(name: string): string | null }): string {
  const zone = headers.get('x-vercel-ip-timezone')
  if (!zone) return FALLBACK
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    return FALLBACK
  }
}
