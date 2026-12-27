import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  // Private pages use noindex metadata and authentication; crawlers must be
  // allowed to see noindex. Only machine endpoints are disallowed here.
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/auth/'] },
    sitemap: SITE_URL + '/sitemap.xml',
  }
}
