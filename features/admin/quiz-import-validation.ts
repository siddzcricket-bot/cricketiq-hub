// Shared import rules: the browser preview and protected server action validate
// the same fields. CSV parsing and batching are pure, independently tested helpers.
import { parseCsvRecords } from './csv-records.ts'
import { DIFFICULTIES, ERAS, QUIZ_FORMATS, validId } from './quiz-list-params.ts'

export const QUIZ_IMPORT_HEADERS = [
  'question',
  'option_a',
  'option_b',
  'option_c',
  'option_d',
  'correct',
  'explanation',
  'era',
  'format',
  'difficulty',
  'category_id',
] as const
export const REQUIRED_IMPORT_HEADERS = QUIZ_IMPORT_HEADERS.slice(0, 7)
export const MAX_IMPORT_ROWS = 20_000
export const MAX_IMPORT_BYTES = 25_000_000
export const IMPORT_BATCH_SIZE = 50
export const MAX_IMPORT_ROW_BYTES = 64_000
// Keep requests safely below Next.js's default Server Action body limit.
export const IMPORT_BATCH_BYTES = 256_000

export type QuizImportField = (typeof QUIZ_IMPORT_HEADERS)[number]
export type QuizImportRecord = Record<QuizImportField, string>
export type CsvQuestion = { line: number; record: QuizImportRecord; structuralIssues: string[] }
export type ValidatedQuestion = CsvQuestion & { issues: string[] }
export type QuizImportResult = { ok: boolean; message: string }

const optionFields = ['option_a', 'option_b', 'option_c', 'option_d'] as const
const encoder = new TextEncoder()

export function normalizeImportRecord(input: unknown): QuizImportRecord {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  return Object.fromEntries(
    QUIZ_IMPORT_HEADERS.map((key) => {
      const value = typeof source[key] === 'string' ? source[key].trim() : ''
      return [
        key,
        key === 'correct'
          ? value.toUpperCase()
          : key === 'era' || key === 'format' || key === 'difficulty'
            ? value.toLowerCase()
            : value,
      ]
    }),
  ) as QuizImportRecord
}

export function validateQuestionRecord(
  record: QuizImportRecord,
  categoryIds?: ReadonlySet<string>,
): string[] {
  const issues: string[] = []
  if (!record.question) issues.push('Question is required.')
  const missingOptions = optionFields.filter((field) => !record[field])
  if (missingOptions.length)
    issues.push(
      `Missing option(s): ${missingOptions.map((field) => field.slice(-1).toUpperCase()).join(', ')}.`,
    )
  const options = optionFields.map((field) => record[field]).filter(Boolean)
  if (new Set(options.map((option) => option.toLowerCase())).size !== options.length)
    issues.push('Answer options must be different.')
  if (!['A', 'B', 'C', 'D'].includes(record.correct))
    issues.push('Correct answer must be A, B, C or D.')
  if (!record.explanation) issues.push('Explanation is required.')
  if (record.era && !ERAS.some((era) => era === record.era))
    issues.push(`Invalid era: ${record.era}.`)
  if (record.format && !QUIZ_FORMATS.some((format) => format.value === record.format))
    issues.push(`Invalid format: ${record.format}.`)
  if (
    record.difficulty &&
    !DIFFICULTIES.some((difficulty) => difficulty.value === record.difficulty)
  )
    issues.push(`Invalid difficulty: ${record.difficulty}.`)
  if (
    record.category_id &&
    (!validId(record.category_id) || (categoryIds && !categoryIds.has(record.category_id)))
  ) {
    issues.push(`Unknown or invalid category ID: ${record.category_id}.`)
  }
  if (encoder.encode(JSON.stringify(record)).length > MAX_IMPORT_ROW_BYTES)
    issues.push('This row exceeds the 64 KB size limit.')
  if (Object.values(record).some((value) => value.includes('\u0000')))
    issues.push('Remove invalid null characters from this row.')
  return issues
}

// Read standard quoted CSV, including Excel's BOM, escaped quotes, commas and
// multiline fields. Preserve the starting physical CSV line for error reports.
export function parseQuizCsv(source: string): CsvQuestion[] {
  return parseCsvRecords(source, REQUIRED_IMPORT_HEADERS, MAX_IMPORT_ROWS, 'questions').map(
    (row) => ({
      ...row,
      record: normalizeImportRecord(row.record),
    }),
  )
}

export function validateImportQuestions(
  rows: CsvQuestion[],
  categoryIds?: ReadonlySet<string>,
): ValidatedQuestion[] {
  const seen = new Map<string, number>()
  return rows.map((row) => {
    const issues = [...row.structuralIssues, ...validateQuestionRecord(row.record, categoryIds)]
    const key = row.record.question.toLowerCase()
    const previous = seen.get(key)
    if (key && previous !== undefined)
      issues.push(`Duplicate question in this file (line ${previous}).`)
    // An invalid first occurrence should not prevent a later valid copy from importing.
    if (!issues.length) seen.set(key, row.line)
    return { ...row, issues }
  })
}

export function quizImportBatches(rows: ValidatedQuestion[]): ValidatedQuestion[][] {
  const batches: ValidatedQuestion[][] = []
  let batch: ValidatedQuestion[] = []
  let bytes = 2
  for (const row of rows) {
    const size = encoder.encode(JSON.stringify(row.record)).length + 1
    if (batch.length && (batch.length >= IMPORT_BATCH_SIZE || bytes + size > IMPORT_BATCH_BYTES)) {
      batches.push(batch)
      batch = []
      bytes = 2
    }
    batch.push(row)
    bytes += size
  }
  if (batch.length) batches.push(batch)
  return batches
}

export function toQuizCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number)[])[],
) {
  // Quoting plus formula protection keeps diagnostic downloads safe to open in Excel.
  const cell = (value: string | number) => {
    const text = String(value)
    const safe = /^[\s]*[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replace(/"/g, '""') + '"'
  }
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
