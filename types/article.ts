export interface Article {
  id: string
  title: string
  slug: string
  summary: string
  category: string
  author: string
  publishedAt: string // ISO date or timestamp from the database
  readMinutes: number
  format: string | null
  categorySlug?: string
  authorId?: string | null
  updatedAt?: string
  coverImage?: string | null
  views?: number
  recentViews?: number
  featured?: boolean
  breaking?: boolean
}
