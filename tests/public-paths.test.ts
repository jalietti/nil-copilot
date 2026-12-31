import { describe, expect, it } from 'vitest'
import { isPublicPath } from '@/lib/public-paths'

describe('isPublicPath', () => {
  it.each([
    '/',
    '/sample-report',
    '/login',
    '/signup',
    '/privacy',
    '/terms',
    '/accessibility',
    '/robots.txt',
    '/sitemap.xml',
    '/.well-known/security.txt',
    '/auth/callback',
    '/api/inngest',
  ])('lets a signed-out visitor open %s', (path) => {
    expect(isPublicPath(path)).toBe(true)
  })

  it.each(['/dashboard', '/brands', '/deals/123', '/account', '/onboarding', '/agree', '/reset-password', '/new-page'])(
    'keeps %s behind the login',
    (path) => {
      expect(isPublicPath(path)).toBe(false)
    },
  )
})
