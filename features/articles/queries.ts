import { visibleBody } from './editorial-blocks'
import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { Article } from '@/types/article'
import { PAGE_SIZE, type ArchiveFilters } from './filters'
export type ArticleRow = {
  id: number
  title: string
  slug: string
  summary: string | null
  body_markdown: string
  format: string | null
  published_at: string | null
  updated_at: string
  category_name: string | null
  category_slug: string | null
  author_name: string
  public_author_id: string | null
  cover_image_url: string | null
  view_count: number
}
export const ARTICLE_COLUMNS =
  'id,title,slug,summary,body_markdown,format,published_at,updated_at,category_name,category_slug,author_name,public_author_id,cover_image_url,view_count'
export function toArticle(row: ArticleRow): Article {
  return {
    id: String(row.id),
    title: row.title,
    slug: row.slug,
    summary: row.summary ?? '',
    category: row.category_name ?? 'Uncategorised',
    categorySlug: row.category_slug ?? '',
    author: row.author_name ?? 'CricketIQ Editorial',
    authorId: row.public_author_id,
    publishedAt: row.published_at ?? '',
    updatedAt: row.updated_at,
    readMinutes: Math.max(
      1,
      Math.round(visibleBody(row.body_markdown).trim().split(/\s+/).filter(Boolean).length / 200),
    ),
    format: row.format,
    coverImage: row.cover_image_url,
    views: Number(row.view_count ?? 0),
  }
}
export const getPublishedArticles = cache(async (limit = 12): Promise<Article[]> => {
  const { data, error } = await createPublicClient()
    .from('article_public_catalog')
    .select(ARTICLE_COLUMNS)
    .order('published_at', { ascending: false })
    .limit(limit)
  if (error) throw Error(error.message)
  return ((data ?? []) as ArticleRow[]).map(toArticle)
})
export const getTrendingArticles = cache(async (limit = 6): Promise<Article[]> => {
  const s = createPublicClient(),
    { data: rank, error } = await s.rpc('trending_article_ids', { p_limit: limit })
  if (error) throw Error(error.message)
  const ids = (rank ?? []) as { id: number; recent_views: number }[]
  if (!ids.length) return []
  const { data, error: fetchError } = await s
    .from('article_public_catalog')
    .select(ARTICLE_COLUMNS)
    .in(
      'id',
      ids.map((x) => x.id),
    )
  if (fetchError) throw Error(fetchError.message)
  const byId = new Map(((data ?? []) as ArticleRow[]).map((x) => [x.id, toArticle(x)]))
  return ids.flatMap((x) =>
    byId.has(x.id) ? [{ ...byId.get(x.id)!, recentViews: Number(x.recent_views) }] : [],
  )
})
// Both homepage sections use this request-scoped snapshot rather than querying
// the same article catalog and trending ranking with different limits.
export const getCuratedArticle = cache(async (): Promise<Article | null> => {
  const {data,error}=await createPublicClient().rpc('curated_article')
  if(error || !data) return null
  return {...toArticle(data as ArticleRow),featured:data.featured===true,breaking:data.breaking===true}
})
export const getHomeArticles = cache(async () =>
  Promise.all([getPublishedArticles(12), getTrendingArticles(6)]),
)
export const getActiveCategories = cache(async () => {
  const { data, error } = await createPublicClient()
    .from('article_categories')
    .select('name,slug')
    .eq('is_active', true)
    .order('name')
  if (error) throw Error(error.message)
  return data ?? []
})
export const getPublicAuthors = cache(async () => {
  const { data, error } = await createPublicClient()
    .from('author_profiles')
    .select('user_id,name,bio,photo_url')
    .order('name')
    .limit(100)
  if (error) throw Error(error.message)
  return data ?? []
})
export const getArticleArchive = cache(
  async (f: ArchiveFilters): Promise<{ articles: Article[]; total: number }> => {
    const s = createPublicClient(),
      from = (f.page - 1) * PAGE_SIZE
    let request = s
      .from('article_public_catalog')
      .select(ARTICLE_COLUMNS, { count: 'exact' })
      .range(from, from + PAGE_SIZE - 1)
    if (f.sort === 'views')
      request = request
        .order('view_count', { ascending: false })
        .order('published_at', { ascending: false })
    else request = request.order('published_at', { ascending: f.sort === 'oldest' })
    if (f.category) request = request.eq('category_slug', f.category)
    if (f.format) request = request.eq('format', f.format)
    if (f.from && !Number.isNaN(Date.parse(f.from)))
      request = request.gte('published_at', f.from + 'T00:00:00+05:30')
    if (f.to && !Number.isNaN(Date.parse(f.to)))
      request = request.lt(
        'published_at',
        new Date(Date.parse(f.to + 'T00:00:00+05:30') + 86400000).toISOString(),
      )
    if (f.author) request = request.eq('public_author_id', f.author)
    if (f.query) {
      const term = f.query.replace(/[%_,()*]/g, ' ').trim()
      if (term)
        request = request.or(
          'title.ilike.%' +
            term +
            '%,summary.ilike.%' +
            term +
            '%,author_name.ilike.%' +
            term +
            '%',
        )
    }
    const { data, error, count } = await request
    if (error && error.code !== 'PGRST103') throw Error(error.message)
    return { articles: ((data ?? []) as ArticleRow[]).map(toArticle), total: count ?? 0 }
  },
)

export const getPopularAuthors = cache(async () => {
  const { data, error } = await createPublicClient().rpc('popular_article_authors', { p_limit: 6 })
  if (error) throw Error(error.message)
  return (data ?? []) as {
    user_id: string
    name: string
    bio: string
    photo_url: string | null
    views: number
    articles: number
  }[]
})
