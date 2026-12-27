import type { Article } from '@/types/article'

export interface ArticleDetail extends Article {
  body: string
  seoTitle: string | null
  seoDescription: string | null
  categoryId: number | null
}
