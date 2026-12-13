import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { Article } from '@/types/article'
import { PAGE_SIZE, type ArchiveFilters } from '@/features/articles/filters'

// Shape of a row as Supabase returns it (snake_case, with the category joined in).
export type ArticleRow = {
  id: number
  title: string
  slug: string
  summary: string | null
  body_markdown: string
  format: string | null
  published_at: string | null
  article_categories: { name: string } | null
}

export const ARTICLE_COLUMNS =
  'id, title, slug, summary, body_markdown, format, published_at, article_categories(name)'

export function toArticle(row: ArticleRow): Article {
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

// Latest published articles, newest first (used by the homepage).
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

// Active categories for the archive filter dropdown.
export const getActiveCategories = cache(async () => {
  const supabase = createPublicClient()

  const { data, error } = await supabase
    .from('article_categories')
    .select('name, slug')
    .eq('is_active', true)
    .order('name')

  if (error) {
    throw new Error(`Could not load categories: ${error.message}`)
  }

  return (data ?? []) as { name: string; slug: string }[]
})

// One page of published articles, with filters, search and sorting applied.
export const getArticleArchive = cache(
  async (filters: ArchiveFilters): Promise<{ articles: Article[]; total: number }> => {
    const supabase = createPublicClient()
    const from = (filters.page - 1) * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    // The filter uses the category's id, so look it up from its slug first.
    let categoryId: number | null = null
    if (filters.category) {
      const { data: category, error: categoryError } = await supabase
        .from('article_categories')
        .select('id')
        .eq('slug', filters.category)
        .maybeSingle()

      if (categoryError) {
        throw new Error(`Could not load category: ${categoryError.message}`)
      }
      if (!category) {
        return { articles: [], total: 0 }
      }
      categoryId = category.id
    }

    let request = supabase
      .from('articles')
      .select(ARTICLE_COLUMNS, { count: 'exact' })
      .eq('status', 'published')
      .order('published_at', { ascending: filters.sort === 'oldest' })
      .range(from, to)

    if (categoryId !== null) {
      request = request.eq('category_id', categoryId)
    }

    if (filters.format) {
      request = request.eq('format', filters.format)
    }

    if (filters.query) {
      // Remove characters that have special meaning in the search syntax.
      const term = filters.query.replace(/[%_,()*]/g, ' ').trim()
      if (term) {
        request = request.or(`title.ilike.%${term}%,summary.ilike.%${term}%`)
      }
    }

    const { data, error, count } = await request

    if (error) {
      throw new Error(`Could not load articles: ${error.message}`)
    }

    return {
      articles: ((data ?? []) as unknown as ArticleRow[]).map(toArticle),
      total: count ?? 0,
    }
  }
)