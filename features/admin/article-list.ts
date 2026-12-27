import type { SupabaseClient } from '@supabase/supabase-js'
import { FORMAT_OPTIONS } from '@/features/articles/filters'
import {
  ADMIN_PAGE_SIZE,
  adminHref,
  cleanSearch,
  first,
  pageFrom,
  type RawParams,
} from '@/features/admin/list-params'

export const SORT_COLUMNS = [
  'updated',
  'created',
  'title',
  'category',
  'format',
  'status',
  'published',
] as const

export type SortColumn = (typeof SORT_COLUMNS)[number]
export type SortDirection = 'asc' | 'desc'

export const COLUMN_LABELS: Record<SortColumn, string> = {
  updated: 'Updated',
  created: 'Created',
  title: 'Title',
  category: 'Category',
  format: 'Format',
  status: 'Status',
  published: 'Published',
}

// The ready-made choices in the sort dropdown. Column headings can sort by more than these.
export const SORT_PRESETS = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'created_desc', label: 'Newest created' },
  { value: 'created_asc', label: 'Oldest created' },
  { value: 'title_asc', label: 'Title A–Z' },
  { value: 'title_desc', label: 'Title Z–A' },
  { value: 'published_desc', label: 'Publish date' },
] as const

// The direction used the first time a column is chosen.
const DEFAULT_DIRECTION: Record<SortColumn, SortDirection> = {
  updated: 'desc',
  created: 'desc',
  title: 'asc',
  category: 'asc',
  format: 'asc',
  status: 'asc',
  published: 'desc',
}

export type ArticleListFilters = {
  q: string
  status: 'all' | 'draft' | 'published'
  category: string // '' = all, 'none' = uncategorised, otherwise a category id
  format: string
  sort: SortColumn
  dir: SortDirection
  page: number
}

export type AdminArticleRow = {
  id: number
  title: string
  slug: string
  status: string
  format: string | null
  created_at: string
  updated_at: string
  published_at: string | null
  category_id: number | null
  article_categories: { name: string } | null
}

const SORT_PATTERN = new RegExp(`^(${SORT_COLUMNS.join('|')})_(asc|desc)$`)

export function parseArticleFilters(raw: RawParams): ArticleListFilters {
  const status = first(raw.status)
  const category = first(raw.category)
  const format = first(raw.format)

  // The sort is one value such as "title_asc", used by both the dropdown and the column headings.
  const match = SORT_PATTERN.exec(first(raw.sort))
  const sort = (match?.[1] as SortColumn | undefined) ?? 'updated'
  const dir = (match?.[2] as SortDirection | undefined) ?? DEFAULT_DIRECTION[sort]

  return {
    q: cleanSearch(first(raw.q)),
    status: status === 'draft' || status === 'published' ? status : 'all',
    category: category === 'none' || /^\d{1,9}$/.test(category) ? category : '',
    format: FORMAT_OPTIONS.some((option) => option.value === format) ? format : '',
    sort,
    dir,
    page: pageFrom(raw),
  }
}

// Link to the article list with the current filters plus any changes.
export function articleListHref(
  filters: ArticleListFilters,
  changes: Partial<ArticleListFilters> = {},
): string {
  const merged = { ...filters, ...changes }
  const isDefaultSort = merged.sort === 'updated' && merged.dir === 'desc'

  return adminHref('/admin/articles', {
    q: merged.q,
    status: merged.status === 'all' ? '' : merged.status,
    category: merged.category,
    format: merged.format,
    sort: isDefaultSort ? '' : `${merged.sort}_${merged.dir}`,
    page: merged.page,
  })
}

// Link for a column heading: clicking the active column flips its direction.
export function sortHref(filters: ArticleListFilters, column: SortColumn): string {
  const active = filters.sort === column
  const dir: SortDirection = active
    ? filters.dir === 'asc'
      ? 'desc'
      : 'asc'
    : DEFAULT_DIRECTION[column]
  return articleListHref(filters, { sort: column, dir, page: 1 })
}

// One page of articles with all filters and sorting applied.
export async function getAdminArticles(supabase: SupabaseClient, filters: ArticleListFilters) {
  const from = (filters.page - 1) * ADMIN_PAGE_SIZE
  const to = from + ADMIN_PAGE_SIZE - 1
  const ascending = filters.dir === 'asc'

  let request = supabase
    .from('articles')
    .select(
      'id, title, slug, status, format, created_at, updated_at, published_at, category_id, article_categories(name)',
      { count: 'exact' },
    )

  if (filters.status !== 'all') request = request.eq('status', filters.status)
  if (filters.category === 'none') request = request.is('category_id', null)
  else if (filters.category) request = request.eq('category_id', Number(filters.category))
  if (filters.format) request = request.eq('format', filters.format)
  if (filters.q) request = request.or(`title.ilike.%${filters.q}%,slug.ilike.%${filters.q}%`)

  // One sort at a time. Empty values always go last.
  switch (filters.sort) {
    case 'title':
      request = request.order('title', { ascending })
      break
    case 'category':
      request = request.order('article_categories(name)', { ascending, nullsFirst: false })
      break
    case 'format':
      request = request.order('format', { ascending, nullsFirst: false })
      break
    case 'status':
      request = request.order('status', { ascending })
      break
    case 'published':
      request = request.order('published_at', { ascending, nullsFirst: false })
      break
    case 'created':
      request = request.order('created_at', { ascending })
      break
    default:
      request = request.order('updated_at', { ascending })
  }

  const { data, error, count } = await request.order('id', { ascending: false }).range(from, to)

  // Asking for a page past the end is not a real failure: show an empty page.
  if (error?.code === 'PGRST103') return { rows: [] as AdminArticleRow[], total: 0 }
  if (error) throw new Error(`Could not load articles: ${error.message}`)

  return { rows: (data ?? []) as unknown as AdminArticleRow[], total: count ?? 0 }
}

// Counts for the category tabs. They follow the status, format and search filters.
export async function getArticleCategoryTabs(
  supabase: SupabaseClient,
  filters: ArticleListFilters,
) {
  const [categories, counts] = await Promise.all([
    supabase.from('article_categories').select('id, name').order('name'),
    supabase.rpc('admin_article_category_counts', {
      p_status: filters.status === 'all' ? null : filters.status,
      p_format: filters.format || null,
      p_q: filters.q || null,
    }),
  ])

  if (categories.error || counts.error) throw new Error('Could not load category counts')

  const byCategory = new Map<number | null, number>()
  for (const row of (counts.data ?? []) as { category_id: number | null; total: number }[]) {
    byCategory.set(row.category_id, Number(row.total))
  }

  return {
    total: [...byCategory.values()].reduce((sum, value) => sum + value, 0),
    uncategorised: byCategory.get(null) ?? 0,
    categories: ((categories.data ?? []) as { id: number; name: string }[]).map((category) => ({
      id: category.id,
      name: category.name,
      count: byCategory.get(category.id) ?? 0,
    })),
  }
}
