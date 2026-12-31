import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-url'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/sample-report', '/signup', '/login', '/privacy', '/terms', '/accessibility'].map((path) => ({
    url: `${siteUrl()}${path}`,
  }))
}
