// Quiz list URL state is shared by the server queries, filters and bulk actions.
import { DIFFICULTIES, ERAS, FORMATS } from '../quiz/filters.ts'
import { quizDateRange, type QuizDateFields } from './quiz-dates.ts'
import {
  ADMIN_PAGE_SIZE,
  adminHref,
  cleanSearch,
  first,
  pageFrom,
  type RawParams,
} from './list-params.ts'

export const QUIZ_FORMATS = [...FORMATS, { value: 'other', label: 'Other' }] as const
export { DIFFICULTIES, ERAS }

export const QUIZ_SORT_COLUMNS = [
  'question',
  'category',
  'era',
  'format',
  'difficulty',
  'status',
  'created',
  'created_time',
  'updated',
  'deleted',
  'batch',
] as const
export type QuizSortColumn = (typeof QUIZ_SORT_COLUMNS)[number]
type SortDirection = 'asc' | 'desc'

export const QUIZ_COLUMN_LABELS: Record<QuizSortColumn, string> = {
  question: 'Question',
  category: 'Category',
  era: 'Era',
  format: 'Format',
  difficulty: 'Difficulty',
  status: 'Status',
  created: 'Added date',
  created_time: 'Added time',
  updated: 'Updated',
  deleted: 'Deleted',
  batch: 'Import batch',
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

export type QuizListFilters = QuizDateFields & {
  view: 'bank' | 'trash'
  batch: string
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
    view: first(raw.view) === 'trash' ? 'trash' : 'bank',
    batch: first(raw.batch) === 'none' || validId(first(raw.batch)) ? first(raw.batch) : '',
    fromDate: first(raw.fromDate).slice(0, 30),
    toDate: first(raw.toDate).slice(0, 30),
    fromTime: first(raw.fromTime).slice(0, 30),
    toTime: first(raw.toTime).slice(0, 30),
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
    view: merged.view === 'trash' ? 'trash' : '',
    batch: merged.batch,
    fromDate: merged.fromDate,
    toDate: merged.toDate,
    fromTime: merged.fromTime,
    toTime: merged.toTime,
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
  const dir =
    filters.sort === column
      ? filters.dir === 'asc'
        ? 'desc'
        : 'asc'
      : ['updated', 'created', 'created_time', 'deleted', 'batch'].includes(column)
        ? 'desc'
        : 'asc'
  return quizListHref(filters, { sort: column, dir, page: 1 })
}

// The same conditions are used for reading and editing the filtered bank.
// That keeps "all matching questions" independent of the current page.
type Condition = {
  column: string
  operator: 'eq' | 'is' | 'ilike' | 'gte' | 'lt' | 'not.is'
  value: string | boolean
}

export function quizConditions(filters: QuizListFilters): Condition[] {
  const dates = quizDateRange(filters)
  if (dates.error) throw new Error(dates.error)
  const conditions: Condition[] = [
    { column: 'deleted_at', operator: filters.view === 'trash' ? 'not.is' : 'is', value: 'null' },
  ]
  if (filters.batch)
    conditions.push({
      column: 'import_batch_id',
      operator: filters.batch === 'none' ? 'is' : 'eq',
      value: filters.batch === 'none' ? 'null' : filters.batch,
    })
  if (dates.from) conditions.push({ column: 'created_at', operator: 'gte', value: dates.from })
  if (dates.to) conditions.push({ column: 'created_at', operator: 'lt', value: dates.to })
  if (filters.status !== 'all') {
    conditions.push({
      column: 'is_published',
      operator: 'eq',
      value: filters.status === 'published',
    })
  }
  if (filters.category === 'none') {
    conditions.push({ column: 'category_id', operator: 'is', value: 'null' })
  } else if (filters.category) {
    conditions.push({ column: 'category_id', operator: 'eq', value: filters.category })
  }
  for (const column of ['era', 'format', 'difficulty'] as const) {
    if (filters[column]) conditions.push({ column, operator: 'eq', value: filters[column] })
  }
  if (filters.q)
    conditions.push({ column: 'question_text', operator: 'ilike', value: `%${filters.q}%` })
  return conditions
}

// All filter fields travel together; destructive actions never silently drop a
// malformed date, batch or other filter and accidentally widen the selection.
export function quizFilterFields(filters: QuizListFilters): Record<string, string> {
  return {
    q: filters.q,
    status: filters.status,
    category: filters.category,
    era: filters.era,
    format: filters.format,
    difficulty: filters.difficulty,
    view: filters.view,
    batch: filters.batch,
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    fromTime: filters.fromTime,
    toTime: filters.toTime,
    sort: `${filters.sort}_${filters.dir}`,
  }
}

export function readBulkFilters(form: FormData): QuizListFilters | null {
  const raw: RawParams = {}
  for (const key of Object.keys(quizFilterFields(parseQuizFilters({})))) {
    const value = form.get(key)
    if (typeof value !== 'string') return null
    raw[key] = value
  }
  const parsed = parseQuizFilters(raw)
  if (
    quizDateRange(parsed).error ||
    Object.entries(quizFilterFields(parsed)).some(([key, value]) => raw[key] !== value)
  )
    return null
  return parsed
}

export function quizManagementFilters(filters: QuizListFilters) {
  const dates = quizDateRange(filters)
  if (dates.error) throw new Error(dates.error)
  return {
    view: filters.view,
    q: filters.q,
    status: filters.status,
    category: filters.category,
    era: filters.era,
    format: filters.format,
    difficulty: filters.difficulty,
    batch: filters.batch,
    from: dates.from,
    to: dates.to,
  }
}

export const QUIZ_ACTIONS = ['publish', 'unpublish', 'trash', 'restore', 'purge', 'edit'] as const
export type QuizAction = (typeof QUIZ_ACTIONS)[number]
export type QuizManagementRequest = {
  filters: QuizListFilters
  action: QuizAction
  scope: 'selected' | 'matching'
  ids: string[]
  expected: number
  changes: Record<string, string>
}

// Row actions always override bulk selection. The expected row count is sent
// to the database so an outdated all-matching selection fails safely.
export function parseManagementRequest(form: FormData): QuizManagementRequest | { error: string } {
  const filters = readBulkFilters(form)
  if (!filters) return { error: 'Invalid filters. Refresh the list and try again.' }
  const rowAction = form.get('rowAction')
  const match =
    typeof rowAction === 'string'
      ? /^(publish|unpublish|trash|restore|purge):([1-9]\d*)$/.exec(rowAction)
      : null
  if (rowAction !== null && (!match || !validId(match[2]))) return { error: 'Invalid question.' }
  const action = (match ? match[1] : form.get('action')) as QuizAction
  if (!QUIZ_ACTIONS.includes(action)) return { error: 'Choose an action.' }
  if ((filters.view === 'trash') !== (action === 'restore' || action === 'purge'))
    return { error: 'Invalid action for this view.' }
  const scope = match ? 'selected' : form.get('scope')
  if (scope !== 'selected' && scope !== 'matching') return { error: 'Invalid selection.' }
  const ids = match ? [match[2]] : [...new Set(form.getAll('question_id').map(String))]
  if (
    scope === 'selected' &&
    (!ids.length || ids.length > ADMIN_PAGE_SIZE || ids.some((id) => !validId(id)))
  )
    return { error: 'Select at least one question on the current page.' }
  const expected = scope === 'selected' ? ids.length : Number(form.get('expected'))
  if (!Number.isSafeInteger(expected) || expected < 1 || expected > 2_000_000_000)
    return { error: 'Invalid question count.' }
  const changes: Record<string, string> = {}
  if (action === 'edit') {
    for (const key of ['category', 'era', 'format', 'difficulty'] as const) {
      const value = form.get(`edit_${key}`)
      if (typeof value !== 'string' || value === 'keep') continue
      const valid =
        key === 'category'
          ? value === '' || validId(value)
          : key === 'era'
            ? value === '' || ERAS.some((item) => item === value)
            : key === 'format'
              ? value === '' || QUIZ_FORMATS.some((item) => item.value === value)
              : DIFFICULTIES.some((item) => item.value === value)
      if (!valid) return { error: 'Invalid bulk edit value.' }
      changes[key] = value
    }
    if (!Object.keys(changes).length) return { error: 'Choose at least one field to change.' }
  }
  return { filters, action, scope, ids: scope === 'selected' ? ids : [], expected, changes }
}

// Retained for the original publication regression tests and URL contract.
export function parsePublicationRequest(form: FormData) {
  if (form.get('publication') !== null && form.get('action') === null)
    form.set('action', String(form.get('publication')))
  const result = parseManagementRequest(form)
  if ('error' in result) return result
  if (result.action !== 'publish' && result.action !== 'unpublish')
    return { error: 'Choose a publication action.' }
  return {
    filters: result.filters,
    published: result.action === 'publish',
    scope: result.scope,
    ids: result.ids,
  }
}
