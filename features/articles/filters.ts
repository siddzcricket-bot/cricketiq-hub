export const PAGE_SIZE = 6

export const FORMAT_OPTIONS = [
  { value: 'test', label: 'Test' },
  { value: 'odi', label: 'ODI' },
  { value: 't20i', label: 'T20 International' },
  { value: 't20_league', label: 'T20 League' },
  { value: 'general', label: 'General' },
] as const

export type FormatValue = (typeof FORMAT_OPTIONS)[number]['value']

export type RawSearchParams = Record<string, string | string[] | undefined>

export type ArchiveFilters = {
  category: string | null
  format: FormatValue | null
  query: string
  sort: 'newest' | 'oldest'
  page: number
}

// Takes whatever arrived in the URL and returns clean, safe values.
export function parseArchiveParams(raw: RawSearchParams): ArchiveFilters {
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value

  const categoryValue = first(raw.category) ?? ''
  const formatValue = first(raw.format) ?? ''
  const sortValue = first(raw.sort) ?? ''
  const pageValue = first(raw.page) ?? '1'
  const queryValue = first(raw.q) ?? ''

  return {
    category: /^[a-z0-9-]{1,60}$/.test(categoryValue) ? categoryValue : null,
    format: FORMAT_OPTIONS.find((option) => option.value === formatValue)?.value ?? null,
    query: queryValue.slice(0, 100).trim(),
    sort: sortValue === 'oldest' ? 'oldest' : 'newest',
    page: Math.max(1, Number.parseInt(pageValue, 10) || 1),
  }
}

// Builds a link to the archive with the current filters, plus any changes.
export function archiveHref(
  filters: ArchiveFilters,
  changes: Partial<ArchiveFilters> = {}
): string {
  const merged = { ...filters, ...changes }
  const params = new URLSearchParams()

  if (merged.category) params.set('category', merged.category)
  if (merged.format) params.set('format', merged.format)
  if (merged.query) params.set('q', merged.query)
  if (merged.sort !== 'newest') params.set('sort', merged.sort)
  if (merged.page > 1) params.set('page', String(merged.page))

  const queryString = params.toString()
  return queryString ? `/articles?${queryString}` : '/articles'
}