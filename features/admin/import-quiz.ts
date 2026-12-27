'use server'

import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'
import {
  IMPORT_BATCH_SIZE,
  IMPORT_BATCH_BYTES,
  normalizeImportRecord,
  validateImportQuestions,
  type QuizImportRecord,
  type QuizImportResult,
} from './quiz-import-validation'
import { validId } from './quiz-list-params'

export async function startQuizImport(details: {
  key: string
  file: string
  total: number
  valid: number
  publish: boolean
}): Promise<string> {
  const { supabase } = await requireAdmin()
  const { key, file, total, valid, publish } = details
  if (
    !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(key) ||
    typeof file !== 'string' ||
    !file.trim() ||
    file.length > 255 ||
    !Number.isInteger(total) ||
    total < 1 ||
    total > 20000 ||
    !Number.isInteger(valid) ||
    valid < 1 ||
    valid > total ||
    typeof publish !== 'boolean'
  )
    throw new Error('Invalid import session.')
  const { data, error } = await supabase.rpc('admin_start_quiz_import', {
    p_key: key,
    p_file: file,
    p_total: total,
    p_valid: valid,
    p_publish: publish,
  })
  if (error || !data) throw new Error(error?.message ?? 'Could not start import')
  revalidatePath('/admin/quiz/history')
  return String(data)
}

type ValidChunkRow = { line: number; record: QuizImportRecord }
type InvalidChunkRow = { line: number; question: string; issue: string }

async function submitChunk(batchId: string, rows: Record<string, unknown>[]) {
  const { supabase } = await requireAdmin()
  if (
    !validId(batchId) ||
    !rows.length ||
    rows.length > IMPORT_BATCH_SIZE ||
    new TextEncoder().encode(JSON.stringify(rows)).length > 500_000 ||
    rows.some(
      (row) =>
        !Number.isSafeInteger(row.line) || Number(row.line) < 1 || Number(row.line) > 2_147_483_647,
    )
  )
    throw new Error('Invalid import chunk.')
  const { data, error } = await supabase.rpc('admin_quiz_import_chunk', {
    p_batch_id: Number(batchId),
    p_rows: rows,
  })
  if (error || !Array.isArray(data) || data.length !== rows.length)
    throw new Error(error?.message ?? 'Incomplete import response.')
  const results = data as { csv_line: number; ok: boolean; message: string }[]
  revalidatePath('/admin/quiz/history')
  revalidatePath('/admin/quiz/activity')
  if (results.some((result) => result.ok)) {
    revalidatePath('/admin/quiz')
    revalidatePath('/admin')
    revalidatePath('/quiz')
    revalidatePath('/quiz/play')
  }
  return results
}

// Save validation errors without creating a question; this makes the issue
// report available from Import History after the browser session has ended.
export async function recordQuizImportIssues(batchId: string, rows: InvalidChunkRow[]) {
  if (!Array.isArray(rows) || !rows.length || rows.length > IMPORT_BATCH_SIZE)
    throw new Error('Invalid issue chunk.')
  await submitChunk(
    batchId,
    rows.map((row) => ({
      line: row.line,
      kind: 'invalid',
      question: String(row.question).slice(0, 1000),
      issue: String(row.issue).slice(0, 1000),
    })),
  )
}

// The database stores a receipt for every source line. Retrying a chunk after a
// lost network response returns that receipt rather than creating another row.
export async function importQuiz(
  batchId: string,
  rows: ValidChunkRow[],
): Promise<QuizImportResult[]> {
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > IMPORT_BATCH_SIZE ||
    new TextEncoder().encode(JSON.stringify(rows)).length > IMPORT_BATCH_BYTES + 4096
  )
    throw new Error('Invalid import batch.')
  const checked = validateImportQuestions(
    rows.map(({ line, record }) => ({
      record: normalizeImportRecord(record),
      line,
      structuralIssues: [],
    })),
  )
  const results = await submitChunk(
    batchId,
    checked.map(({ line, record, issues }) => ({
      line,
      kind: 'valid',
      question: record.question.slice(0, 4000),
      issue: issues.join(' '),
      payload: {
        question: record.question,
        options: [record.option_a, record.option_b, record.option_c, record.option_d],
        correct: ['A', 'B', 'C', 'D'].indexOf(record.correct) + 1,
        explanation: record.explanation,
        era: record.era,
        format: record.format,
        difficulty: record.difficulty || 'beginner',
        category_id: record.category_id,
      },
    })),
  )
  return results.map((result) => ({ ok: result.ok, message: result.message }))
}
