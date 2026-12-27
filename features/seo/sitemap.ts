import { createPublicClient } from '@/lib/supabase/public'
import { publicPages } from './catalog'
import { SITE_URL } from '@/lib/site'

type Entry = { url: string; lastModified?: string }
type CatalogRow = {
  slug: string
  updated_at: string
  public_author_id: string | null
  category_slug: string | null
}

// Read only public, published catalog rows; paginate below Supabase's row cap.
export async function sitemapEntries(): Promise<Entry[]> {
  const entries: Entry[] = publicPages.map(([path]) => ({ url: SITE_URL + path }))
  const authors = new Set<string>()
  const categories = new Set<string>()
  const db = createPublicClient()
  const { data: active, error: categoryError } = await db
    .from('article_categories')
    .select('slug')
    .eq('is_active', true)
  if (categoryError) throw Error(categoryError.message)
  const activeSlugs = new Set((active ?? []).map((row) => row.slug))
  for (let start = 0; ; start += 500) {
    const { data, error } = await db
      .from('article_public_catalog')
      .select('slug,updated_at,public_author_id,category_slug')
      .order('id')
      .range(start, start + 499)
    if (error) throw Error(error.message)
    const rows = (data ?? []) as CatalogRow[]
    for (const row of rows) {
      if (/^[a-z0-9-]+$/.test(row.slug))
        entries.push({ url: SITE_URL + '/articles/' + row.slug, lastModified: row.updated_at })
      if (row.public_author_id) authors.add(row.public_author_id)
      if (row.category_slug && activeSlugs.has(row.category_slug)) categories.add(row.category_slug)
    }
    if (rows.length < 500) break
    if (entries.length >= 49000) throw Error('Sitemap requires splitting into multiple files.')
  }
  for (const slug of categories)
    entries.push({ url: SITE_URL + '/articles/category/' + encodeURIComponent(slug) })
  for (const id of authors) entries.push({ url: SITE_URL + '/authors/' + encodeURIComponent(id) })
  return entries
}
