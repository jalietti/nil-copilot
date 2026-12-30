import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-url'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/auth/', '/dashboard', '/brands', '/deals/', '/account', '/onboarding', '/agree'],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
