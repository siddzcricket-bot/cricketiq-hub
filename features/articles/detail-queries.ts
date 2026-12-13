import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { Article } from '@/types/article'
import type { ArticleDetail } from '@/types/article-details'
import { ARTICLE_COLUMNS, toArticle, type ArticleRow } from '@/features/articles/queries'

type DetailRow = ArticleRow & {
  category_id: number | null
  seo_title: string | null
  seo_description: string | null
}

const SLUG_PATTERN = /^[a-z0-9-]{1,120}$/

// One published article by its slug, or null if it doesn't exist or isn't published.
export const getArticleBySlug = cache(async (slug: string): Promise<ArticleDetail | null> => {
  if (!SLUG_PATTERN.test(slug)) return null

  const supabase = createPublicClient()

  const { data, error } = await supabase
    .from('articles')
    .select(`${ARTICLE_COLUMNS}, category_id, seo_title, seo_description`)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (error) {
    throw new Error(`Could not load article: ${error.message}`)
  }
  if (!data) return null

  const row = data as unknown as DetailRow

  return {
    ...toArticle(row),
    body: row.body_markdown,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    categoryId: row.category_id,
  }
})

// Up to three other published articles from the same category.
export const getRelatedArticles = cache(
  async (categoryId: number | null, excludeId: string): Promise<Article[]> => {
    if (categoryId === null) return []

    const supabase = createPublicClient()

    const { data, error } = await supabase
      .from('articles')
      .select(ARTICLE_COLUMNS)
      .eq('status', 'published')
      .eq('category_id', categoryId)
      .neq('id', Number(excludeId))
      .order('published_at', { ascending: false })
      .limit(3)

    if (error) {
      throw new Error(`Could not load related articles: ${error.message}`)
    }

    return ((data ?? []) as unknown as ArticleRow[]).map(toArticle)
  }
)