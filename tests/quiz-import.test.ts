import assert from 'node:assert/strict'
import test from 'node:test'
import {
  IMPORT_BATCH_BYTES,
  IMPORT_BATCH_SIZE,
  MAX_IMPORT_ROWS,
  QUIZ_IMPORT_HEADERS,
  normalizeImportRecord,
  parseQuizCsv,
  quizImportBatches,
  toQuizCsv,
  validateImportQuestions,
  validateQuestionRecord,
} from '../features/admin/quiz-import-validation.ts'

const base = [
  'Test question',
  'Alpha',
  'Beta',
  'Gamma',
  'Delta',
  'A',
  'Explanation',
  '2000s',
  'odi',
  'beginner',
  '12',
]
const header = QUIZ_IMPORT_HEADERS.join(',')

test('a 10,000-question CSV validates and is split into bounded batches', () => {
  const csv =
    header +
    '\n' +
    Array.from({ length: 10_000 }, (_, i) =>
      [`Question ${i + 1}`, ...base.slice(1)].join(','),
    ).join('\n')
  const rows = validateImportQuestions(parseQuizCsv(csv), new Set(['12']))
  assert.equal(rows.length, 10_000)
  assert.equal(rows.filter((row) => row.issues.length).length, 0)
  const batches = quizImportBatches(rows)
  assert.equal(batches.length, 200)
  assert.equal(batches.flat().length, 10_000)
  assert.ok(batches.every((batch) => batch.length <= IMPORT_BATCH_SIZE))
})

test('upload cap accepts 20,000 rows and rejects files exceeding it', () => {
  const line = base.join(',')
  assert.equal(
    parseQuizCsv(header + '\n' + (line + '\n').repeat(MAX_IMPORT_ROWS)).length,
    MAX_IMPORT_ROWS,
  )
  assert.throws(
    () => parseQuizCsv(header + '\n' + (line + '\n').repeat(MAX_IMPORT_ROWS + 1)),
    /more than 20,000 questions/,
  )
})

test('CSV parser handles UTF-8 BOM, CRLF, quoted commas, escaped quotes and multiline explanations', () => {
  const csv = toQuizCsv(QUIZ_IMPORT_HEADERS, [
    ['Who said "Howzat!", and when?', ...base.slice(1, 6), 'Line 1\nLine 2', ...base.slice(7)],
    ['Next question', ...base.slice(1)],
  ])
  const parsed = parseQuizCsv(csv)
  assert.equal(parsed.length, 2)
  assert.equal(parsed[0].record.question, 'Who said "Howzat!", and when?')
  assert.equal(parsed[0].record.explanation, 'Line 1\nLine 2')
  assert.equal(parsed[0].line, 2)
  assert.equal(parsed[1].line, 4)
})

test('missing headers, empty file and unclosed CSV quote are actionable errors', () => {
  assert.throws(() => parseQuizCsv(''), /empty/)
  assert.throws(() => parseQuizCsv('question,option_a\nTest,A'), /Missing required CSV columns/)
  assert.throws(() => parseQuizCsv(header), /no question rows/)
  assert.throws(() => parseQuizCsv(header + '\n"unclosed'), /Unclosed quoted field.*line 2/)
})

test('invalid record and duplicate questions receive row-specific reasons; a later valid copy can be kept', () => {
  const csv = toQuizCsv(QUIZ_IMPORT_HEADERS, [
    ['Same question', 'Alpha', 'Alpha', 'Gamma', 'Delta', 'X', '', '1900s', 'bad', 'bad', '999'],
    ['Same question', ...base.slice(1)],
    ['Same QUESTION', ...base.slice(1)],
  ])
  const rows = validateImportQuestions(parseQuizCsv(csv), new Set(['12']))
  assert.ok(rows[0].issues.some((issue) => issue.includes('different')))
  assert.ok(rows[0].issues.some((issue) => issue.includes('Correct answer')))
  assert.ok(rows[0].issues.some((issue) => issue.includes('Explanation')))
  assert.ok(rows[0].issues.some((issue) => issue.includes('Invalid era')))
  assert.ok(rows[0].issues.some((issue) => issue.includes('Invalid format')))
  assert.ok(rows[0].issues.some((issue) => issue.includes('category ID')))
  assert.deepEqual(rows[1].issues, [])
  assert.match(rows[2].issues.join(' '), /Duplicate question.*line 3/)
})

test('column mismatch marks only that row, rather than rejecting the entire file', () => {
  const rows = validateImportQuestions(
    parseQuizCsv(
      header +
        '\n' +
        base.slice(0, -1).join(',') +
        '\n' +
        ['Another question', ...base.slice(1)].join(','),
    ),
  )
  assert.match(rows[0].issues.join(' '), /Expected 11 columns, found 10/)
  assert.deepEqual(rows[1].issues, [])
})

test('normalization makes enumerated values case-insensitive and allows optional columns', () => {
  const row = normalizeImportRecord(
    Object.fromEntries(
      QUIZ_IMPORT_HEADERS.slice(0, 7).map((key, i) => [key, i === 5 ? ' a ' : base[i]]),
    ),
  )
  assert.equal(row.correct, 'A')
  assert.deepEqual(validateQuestionRecord(row, new Set(['12'])), [])
  const full = normalizeImportRecord({ ...row, format: 'ODI', difficulty: 'ExPeRt', era: '2000S' })
  assert.equal(full.format, 'odi')
  assert.equal(full.difficulty, 'expert')
  assert.equal(full.era, '2000s')
})

test('batches respect UTF-8 payload size as well as row count', () => {
  const rows = validateImportQuestions(
    parseQuizCsv(
      toQuizCsv(
        QUIZ_IMPORT_HEADERS,
        Array.from({ length: 50 }, (_, i) => [
          `Question ${i}`,
          ...base.slice(1, 6),
          '🏏'.repeat(3500),
          ...base.slice(7),
        ]),
      ),
    ),
  )
  const batches = quizImportBatches(rows)
  assert.ok(batches.length > 1)
  assert.equal(batches.flat().length, 50)
  assert.ok(
    batches.every(
      (batch) =>
        new TextEncoder().encode(JSON.stringify(batch.map((row) => row.record))).length <=
        IMPORT_BATCH_BYTES,
    ),
  )
})

test('CSV reports protect cells that might be spreadsheet formulas', () => {
  assert.match(toQuizCsv(['question'], [['=1+1']]), /"'=1\+1"/)
})
