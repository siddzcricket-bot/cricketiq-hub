import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { sitemapEntries } from '@/features/seo/sitemap'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // At request time so newly published articles appear without a redeploy.
  await connection()
  return sitemapEntries()
}
