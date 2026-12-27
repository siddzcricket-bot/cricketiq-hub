// Shared content management contracts. A Guess record is a single clue, not a
// player profile: difficulty, publication and import metadata belong to the clue.
import { parseCsvRecords } from '../admin/csv-records.ts'
import { quizDateRange } from '../admin/quiz-dates.ts'
import { adminHref, first, pageFrom, type RawParams } from '../admin/list-params.ts'

export const HISTORY_CATEGORIES = [
  'History',
  'Record',
  'Birthday',
  'Debut',
  'Retirement',
  'Historic match',
  'Milestone',
] as const
export const HINT_DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const
export const HINT_ROLES = ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper', 'Other'] as const
export const CMS_MAX_ROWS = 500
export const CMS_MAX_BYTES = 1_000_000
export const CMS_PAGE_SIZE = 20
export type Kind = 'guess' | 'history'
export type CmsInput = {
  title: string
  content: string
  country: string
  era: string
  role: string
  difficulty: string
  category: string
  event_date: string
  explanation: string
  image_url: string
  source_url: string
  is_published: boolean
}
export type CmsRow = CmsInput & {
  id: number
  kind: Kind
  created_at: string
  updated_at: string
  deleted_at: string | null
  import_batch_id: number | null
  author: string | null
}
export type CmsList = { rows: CmsRow[]; total: number }
export type CmsSummary = {
  active: number
  published: number
  drafts: number
  trash: number
  missingSource: number
  missingDescription: number
  countries: string[]
  eras: string[]
  roles: string[]
  categories: string[]
  players?: number
  fewHints?: number
  calendar?: Record<string, number>
}
export type CmsCsvRow = {
  line: number
  record: CmsInput
  issues: string[]
  warning: string[]
  duplicate?: { id: number; trash: boolean }
}
export type Receipt = {
  csv_line: number
  record_label: string
  record_id: number | null
  outcome: 'imported' | 'duplicate' | 'invalid' | 'failed'
  message: string
}
export const isKind = (value: string): value is Kind => value === 'guess' || value === 'history'
export const base = (kind: Kind) => '/admin/' + kind
export const label = (kind: Kind) => (kind === 'guess' ? 'Guess the Player' : 'On This Day')
export const noun = (kind: Kind) => (kind === 'guess' ? 'hints' : 'events')
export const HEADERS = {
  guess: [
    'player_name',
    'country',
    'era',
    'role',
    'difficulty',
    'hint',
    'explanation',
    'source_url',
    'is_published',
  ],
  history: [
    'event_date',
    'title',
    'description',
    'category',
    'image_url',
    'source_url',
    'is_published',
  ],
} as const
export function normalize(s: string) {
  return s.trim().replace(/\s+/g, ' ').toLowerCase()
}
export function duplicateKey(kind: Kind, p: CmsInput) {
  return JSON.stringify(
    kind === 'guess'
      ? [normalize(p.title), normalize(p.country), normalize(p.content)]
      : [p.event_date, normalize(p.title)],
  )
}
export function inputRecord(kind: Kind, p: Record<string, unknown>): CmsInput {
  const get = (name: string) => (typeof p[name] === 'string' ? (p[name] as string).trim() : '')
  const difficulty = HINT_DIFFICULTIES.find((x) => normalize(x) === normalize(get('difficulty')))
  return {
    title: get('title') || get('player_name'),
    content: get('content') || get(kind === 'guess' ? 'hint' : 'description'),
    country: get('country'),
    era: get('era'),
    role: get('role') || 'Other',
    difficulty: difficulty || get('difficulty') || 'Medium',
    category: get('category') || 'History',
    event_date: get('event_date'),
    explanation: get('explanation'),
    image_url: get('image_url'),
    source_url: get('source_url'),
    is_published:
      p.is_published === true ||
      ['true', '1', 'published', 'on', 'yes'].includes(get('is_published').toLowerCase()),
  }
}
export function validDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) return false
  const t = Date.parse(v + 'T00:00:00Z')
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v
}
export function validateRecord(kind: Kind, p: CmsInput): string[] {
  const issues: string[] = []
  if (!p.title || p.title.length > (kind === 'guess' ? 150 : 250))
    issues.push('Enter a valid name or title.')
  if (p.content.length > (kind === 'guess' ? 1000 : 10000) || (kind === 'guess' && !p.content))
    issues.push('Enter a valid hint or description.')
  if (p.explanation.length > 3000) issues.push('Explanation exceeds 3,000 characters.')
  for (const v of [p.source_url, p.image_url])
    if (v) {
      try {
        const u = new URL(v)
        if (!['http:', 'https:'].includes(u.protocol) || v.length > 1000 || /\s/.test(v))
          throw Error()
      } catch {
        issues.push('Use a valid HTTP(S) URL.')
      }
    }
  if (kind === 'guess') {
    if (!p.country || p.country.length > 80 || !p.era || p.era.length > 80 || p.role.length > 80)
      issues.push('Country and era are required (80 characters maximum).')
    if (!HINT_DIFFICULTIES.some((x) => x === p.difficulty))
      issues.push('Difficulty must be Easy, Medium or Hard.')
  } else {
    if (!validDate(p.event_date)) issues.push('Event date must be a valid YYYY-MM-DD date.')
    if (!HISTORY_CATEGORIES.some((x) => x === p.category))
      issues.push('Select a valid history category.')
  }
  if (Object.values(p).some((v) => typeof v === 'string' && v.includes('\u0000')))
    issues.push('Remove invalid null characters.')
  return issues
}
export function hintWarnings(p: CmsInput): string[] {
  const hint = normalize(p.content)
  return [
    ...(p.title && hint.includes(normalize(p.title)) ? ['Hint contains the player name.'] : []),
    ...(p.country && hint.includes(normalize(p.country))
      ? ['Hint mentions the selected country; review whether it reveals the answer.']
      : []),
    ...(p.role && p.role !== 'Other' && hint.includes(normalize(p.role))
      ? ['Hint mentions the playing role.']
      : []),
  ]
}
export function parseContentCsv(kind: Kind, text: string): CmsCsvRow[] {
  const seen = new Map<string, number>()
  return parseCsvRecords(
    text,
    kind === 'guess' ? ['player_name', 'country', 'era', 'hint'] : ['event_date', 'title'],
    CMS_MAX_ROWS,
    noun(kind),
  ).map((row) => {
    const record = inputRecord(kind, row.record),
      issues = [...row.structuralIssues, ...validateRecord(kind, record)],
      key = duplicateKey(kind, record)
    if (seen.has(key)) issues.push('Duplicate in this file (line ' + seen.get(key) + ').')
    if (!issues.length) seen.set(key, row.line)
    return {
      line: row.line,
      record,
      issues,
      warning:
        kind === 'guess' ? hintWarnings(record) : !record.source_url ? ['No source URL.'] : [],
    }
  })
}
export function csvValues(kind: Kind, p: CmsInput): string[] {
  return kind === 'guess'
    ? [
        p.title,
        p.country,
        p.era,
        p.role,
        p.difficulty,
        p.content,
        p.explanation,
        p.source_url,
        String(p.is_published),
      ]
    : [
        p.event_date,
        p.title,
        p.content,
        p.category,
        p.image_url,
        p.source_url,
        String(p.is_published),
      ]
}

export const SORT_COLUMNS = [
  'title',
  'content',
  'event_date',
  'country',
  'era',
  'role',
  'difficulty',
  'category',
  'is_published',
  'created_at',
  'updated_at',
  'deleted_at',
  'import_batch_id',
  'id',
] as const
export type SortColumn = (typeof SORT_COLUMNS)[number]
export const FILTER_KEYS = [
  'q',
  'player',
  'status',
  'category',
  'country',
  'era',
  'role',
  'difficulty',
  'batch',
  'fromDate',
  'fromTime',
  'toDate',
  'toTime',
  'month',
  'day',
  'year',
  'quality',
  'view',
  'sort',
  'dir',
] as const
export type Filters = Record<(typeof FILTER_KEYS)[number], string> & { page: number }
export function filters(raw: RawParams): Filters {
  const f = Object.fromEntries(
    FILTER_KEYS.map((k) => [k, first(raw[k]).trim().slice(0, 100)]),
  ) as Omit<Filters, 'page'>
  f.view = f.view === 'trash' ? 'trash' : 'bank'
  f.status = ['published', 'draft'].includes(f.status) ? f.status : 'all'
  f.sort = SORT_COLUMNS.some((x) => x === f.sort) ? f.sort : 'updated_at'
  f.dir = f.dir === 'asc' ? 'asc' : 'desc'
  if (f.batch && f.batch !== 'none' && !/^[1-9]\d{0,14}$/.test(f.batch))
    throw Error('Invalid import batch.')
  if (
    (f.month && !/^([1-9]|1[0-2])$/.test(f.month)) ||
    (f.day && !/^([1-9]|[12]\d|3[01])$/.test(f.day)) ||
    (f.year && !/^\d{4}$/.test(f.year))
  )
    throw Error('Invalid event date filter.')
  if (f.quality && !['missing_source', 'missing_description', 'few_hints'].includes(f.quality))
    throw Error('Invalid quality filter.')
  const dates = quizDateRange(f)
  if (dates.error) throw Error(dates.error)
  return { ...f, page: Math.min(pageFrom(raw), 1_000_000) }
}
export function rpcFilters(f: Filters) {
  const dates = quizDateRange(f)
  if (dates.error) throw Error(dates.error)
  return {
    ...Object.fromEntries(FILTER_KEYS.map((k) => [k, f[k]])),
    from: dates.from,
    to: dates.to,
  }
}
export function href(kind: Kind, f: Filters, patch: Partial<Filters> = {}) {
  const all = { ...f, ...patch }
  return adminHref(base(kind), {
    ...all,
    status: all.status === 'all' ? '' : all.status,
    view: all.view === 'bank' ? '' : all.view,
  })
}
export function identityKey(name: string, country: string) {
  return JSON.stringify([normalize(name), normalize(country)])
}
export function dateCoverage(calendar: Record<string, number>) {
  // Leap-year reference, so Feb 29 is tracked even outside a leap year.
  const days = Array.from({ length: 366 }, (_, i) =>
    new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(5, 10),
  )
  return days.map((day) => ({ day, count: calendar[day] ?? 0 }))
}
