// Quiz list URL state is shared by the server queries, filters and bulk actions.
import { DIFFICULTIES, ERAS, FORMATS } from '../quiz/filters.ts'
import { ADMIN_PAGE_SIZE, adminHref, cleanSearch, first, pageFrom, type RawParams } from './list-params.ts'

export const QUIZ_FORMATS = [...FORMATS, { value: 'other', label: 'Other' }] as const
export { DIFFICULTIES, ERAS }

export const QUIZ_SORT_COLUMNS = ['question', 'category', 'era', 'format', 'difficulty', 'status', 'created', 'updated'] as const
export type QuizSortColumn = (typeof QUIZ_SORT_COLUMNS)[number]
type SortDirection = 'asc' | 'desc'

export const QUIZ_COLUMN_LABELS: Record<QuizSortColumn, string> = {
  question: 'Question', category: 'Category', era: 'Era', format: 'Format',
  difficulty: 'Difficulty', status: 'Status', created: 'Created', updated: 'Updated',
}

export const QUIZ_SORT_PRESETS = [
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'created_desc', label: 'Newest created' },
  { value: 'created_asc', label: 'Oldest created' },
  { value: 'question_asc', label: 'Question A–Z' },
  { value: 'question_desc', label: 'Question Z–A' },
  { value: 'era_asc', label: 'Earliest era' },
  { value: 'era_desc', label: 'Latest era' },
] as const

export type QuizListFilters = {
  q: string
  status: 'all' | 'draft' | 'published'
  category: string
  era: string
  format: string
  difficulty: string
  sort: QuizSortColumn
  dir: SortDirection
  page: number
}

const SORT_PATTERN = new RegExp(`^(${QUIZ_SORT_COLUMNS.join('|')})_(asc|desc)$`)

export function validId(value: string): boolean {
  return /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value))
}

export function parseQuizFilters(raw: RawParams): QuizListFilters {
  const status = first(raw.status)
  const category = first(raw.category)
  const era = first(raw.era)
  const format = first(raw.format)
  const difficulty = first(raw.difficulty)
  const match = SORT_PATTERN.exec(first(raw.sort))

  return {
    q: cleanSearch(first(raw.q)).trim(),
    status: status === 'draft' || status === 'published' ? status : 'all',
    category: category === 'none' || validId(category) ? category : '',
    era: ERAS.some((value) => value === era) ? era : '',
    format: QUIZ_FORMATS.some((option) => option.value === format) ? format : '',
    difficulty: DIFFICULTIES.some((option) => option.value === difficulty) ? difficulty : '',
    sort: (match?.[1] as QuizSortColumn | undefined) ?? 'updated',
    dir: (match?.[2] as SortDirection | undefined) ?? 'desc',
    page: Math.min(pageFrom(raw), 1_000_000),
  }
}

export function quizListHref(filters: QuizListFilters, changes: Partial<QuizListFilters> = {}) {
  const merged = { ...filters, ...changes }
  return adminHref('/admin/quiz', {
    q: merged.q,
    status: merged.status === 'all' ? '' : merged.status,
    category: merged.category,
    era: merged.era,
    format: merged.format,
    difficulty: merged.difficulty,
    sort: merged.sort === 'updated' && merged.dir === 'desc' ? '' : `${merged.sort}_${merged.dir}`,
    page: merged.page,
  })
}

export function quizSortHref(filters: QuizListFilters, column: QuizSortColumn) {
  const dir = filters.sort === column
    ? (filters.dir === 'asc' ? 'desc' : 'asc')
    : (column === 'updated' || column === 'created' ? 'desc' : 'asc')
  return quizListHref(filters, { sort: column, dir, page: 1 })
}

// The same conditions are used for reading and editing the filtered bank.
// That keeps "all matching questions" independent of the current page.
type Condition = { column: string; operator: 'eq' | 'is' | 'ilike'; value: string | boolean }

export function quizConditions(filters: QuizListFilters): Condition[] {
  const conditions: Condition[] = []
  if (filters.status !== 'all') {
    conditions.push({ column: 'is_published', operator: 'eq', value: filters.status === 'published' })
  }
  if (filters.category === 'none') {
    conditions.push({ column: 'category_id', operator: 'is', value: 'null' })
  } else if (filters.category) {
    conditions.push({ column: 'category_id', operator: 'eq', value: filters.category })
  }
  for (const column of ['era', 'format', 'difficulty'] as const) {
    if (filters[column]) conditions.push({ column, operator: 'eq', value: filters[column] })
  }
  if (filters.q) conditions.push({ column: 'question_text', operator: 'ilike', value: `%${filters.q}%` })
  return conditions
}

// Mutations reject malformed filter values rather than silently widening the selection.
export function readBulkFilters(form: FormData): QuizListFilters | null {
  const raw: RawParams = {}
  for (const key of ['q', 'status', 'category', 'era', 'format', 'difficulty', 'sort'] as const) {
    const value = form.get(key)
    if (typeof value !== 'string') return null
    raw[key] = value
  }
  const parsed = parseQuizFilters(raw)
  if (raw.q !== parsed.q || raw.status !== parsed.status || raw.category !== parsed.category ||
      raw.era !== parsed.era || raw.format !== parsed.format || raw.difficulty !== parsed.difficulty ||
      raw.sort !== `${parsed.sort}_${parsed.dir}`) return null
  return parsed
}

export type QuizPublicationRequest = {
  filters: QuizListFilters
  published: boolean
  scope: 'selected' | 'matching'
  ids: string[]
}

// A row action always targets exactly that row, regardless of the bulk selection.
// For bulk actions the caller must explicitly select either the page IDs or all matches.
export function parsePublicationRequest(form: FormData): QuizPublicationRequest | { error: string } {
  const filters = readBulkFilters(form)
  if (!filters) return { error: 'Invalid filters. Refresh the list and try again.' }

  const rowAction = form.get('rowAction')
  const rowMatch = typeof rowAction === 'string' ? /^(publish|unpublish):([1-9]\d*)$/.exec(rowAction) : null
  if (rowAction !== null && (!rowMatch || !validId(rowMatch[2]))) return { error: 'Invalid question.' }

  const action = rowMatch ? rowMatch[1] : form.get('publication')
  if (action !== 'publish' && action !== 'unpublish') return { error: 'Choose a publication action.' }

  const scope = rowMatch ? 'selected' : form.get('scope')
  if (scope !== 'selected' && scope !== 'matching') return { error: 'Invalid selection.' }

  const ids = rowMatch ? [rowMatch[2]] : [...new Set(form.getAll('question_id').map(String))]
  if (scope === 'selected' && (
    ids.length === 0 || ids.length > ADMIN_PAGE_SIZE || ids.some((id) => !validId(id))
  )) return { error: 'Select at least one question on the current page.' }

  return { filters, published: action === 'publish', scope, ids: scope === 'selected' ? ids : [] }
}
