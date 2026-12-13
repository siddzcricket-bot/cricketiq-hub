export type ArticleCategory =
  | 'International Cricket'
  | 'Domestic Cricket'
  | 'IPL'
  | 'Other T20 Leagues'
  | 'Test Cricket'
  | 'ODI Cricket'
  | 'T20 International'
  | 'Cricket History'
  | 'Records & Statistics'
  | 'Analysis & Opinions'

export interface Article {
  id: string
  title: string
  slug: string
  summary: string
  category: ArticleCategory
  author: string
  publishedAt: string // format: YYYY-MM-DD
  readMinutes: number
  isFeatured?: boolean
}