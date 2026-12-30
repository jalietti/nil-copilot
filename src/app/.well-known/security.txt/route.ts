import { connection } from 'next/server'
import { LEGAL_CONTACT_EMAIL } from '@/lib/legal'
import { siteUrl } from '@/lib/site-url'

const VALID_DAYS = 180

// How a security researcher reports a problem (RFC 9116). The standard requires
// an expiry date, so it's worked out per request instead of going stale.
export async function GET() {
  await connection()
  const expires = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000).toISOString()
  return new Response(
    [
      `Contact: mailto:${LEGAL_CONTACT_EMAIL}`,
      `Expires: ${expires}`,
      'Preferred-Languages: en',
      `Canonical: ${siteUrl()}/.well-known/security.txt`,
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
