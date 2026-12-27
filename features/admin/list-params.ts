// Shared helpers for admin list pages: reading filters from the URL and building links.
export const ADMIN_PAGE_SIZE = 20

export type RawParams = Record<string, string | string[] | undefined>

export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

export function pageFrom(raw: RawParams): number {
  return Math.max(1, Number.parseInt(first(raw.page), 10) || 1)
}

// Cleans text typed into a search box so it is safe inside a database filter.
export function cleanSearch(value: string): string {
  return value
    .replace(/[%_,()*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
}

// Builds a link such as /admin/articles?status=draft. Empty values are left out.
export function adminHref(
  base: string,
  values: Record<string, string | number | null | undefined>,
): string {
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === '') continue
    if (key === 'page' && Number(value) <= 1) continue
    params.set(key, String(value))
  }

  const query = params.toString()
  return query ? `${base}?${query}` : base
}
