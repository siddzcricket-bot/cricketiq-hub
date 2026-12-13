import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { Article } from '@/types/article'

// Shape of a row as Supabase returns it (snake_case, with the category joined in).
type ArticleRow = {
  id: number
  title: string
  slug: string
  summary: string | null
  body_markdown: string
  format: string | null
  published_at: string | null
  article_categories: { name: string } | null
}

const ARTICLE_COLUMNS =
  'id, title, slug, summary, body_markdown, format, published_at, article_categories(name)'

function toArticle(row: ArticleRow): Article {
  const words = row.body_markdown.trim().split(/\s+/).filter(Boolean).length

  return {
    id: String(row.id),
    title: row.title,
    slug: row.slug,
    summary: row.summary ?? '',
    category: row.article_categories?.name ?? 'Uncategorised',
    // Author names are not public yet (profiles are private by design).
    // A public author name is added in Phase 7.
    author: 'CricketIQ Editorial',
    publishedAt: row.published_at ?? '',
    readMinutes: Math.max(1, Math.round(words / 200)),
    format: row.format,
  }
}

// cache() means that within one page load, identical calls share one database request.
export const getPublishedArticles = cache(async (limit = 10): Promise<Article[]> => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .from('articles')
    .select(ARTICLE_COLUMNS)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(limit)

  if (error) {
    throw new Error(`Could not load articles: ${error.message}`)
  }

  return ((data ?? []) as unknown as ArticleRow[]).map(toArticle)
})