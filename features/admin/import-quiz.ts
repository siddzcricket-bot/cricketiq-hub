'use server'

import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'
import {
  IMPORT_BATCH_SIZE, IMPORT_BATCH_BYTES, normalizeImportRecord, validateImportQuestions,
  type QuizImportRecord, type QuizImportResult,
} from './quiz-import-validation'

// Each question is still created atomically by the existing admin_create_quiz RPC.
// Limit concurrent requests so large imports do not swamp the database.
const CONCURRENT_WRITES = 4

export async function importQuiz(rows: QuizImportRecord[], publish: boolean): Promise<QuizImportResult[]> {
  const { supabase } = await requireAdmin()
  if (!Array.isArray(rows) || !rows.length || rows.length > IMPORT_BATCH_SIZE ||
      new TextEncoder().encode(JSON.stringify(rows)).length > IMPORT_BATCH_BYTES ||
      typeof publish !== 'boolean') {
    throw new Error('Invalid import batch.')
  }

  const checked = validateImportQuestions(rows.map((record, index) => ({
    record: normalizeImportRecord(record), line: index + 1, structuralIssues: [],
  })))

  const results: QuizImportResult[] = []
  for (let start = 0; start < checked.length; start += CONCURRENT_WRITES) {
    const group = checked.slice(start, start + CONCURRENT_WRITES)
    const received = await Promise.all(group.map(async ({ record, issues }) => {
      if (issues.length) return { ok: false, message: issues.join(' ') }
      const { error } = await supabase.rpc('admin_create_quiz', {
        p: {
          question: record.question,
          options: [record.option_a, record.option_b, record.option_c, record.option_d],
          correct: ['A', 'B', 'C', 'D'].indexOf(record.correct) + 1,
          explanation: record.explanation,
          era: record.era,
          format: record.format,
          difficulty: record.difficulty || 'beginner',
          category_id: record.category_id,
          published: publish,
        },
      })
      return { ok: !error, message: error?.message ?? 'Imported' }
    }))
    results.push(...received)
  }

  // Refresh the real database-backed bank even if only some rows succeeded.
  if (results.some((result) => result.ok)) {
    revalidatePath('/admin/quiz')
    revalidatePath('/admin')
    revalidatePath('/quiz')
    revalidatePath('/quiz/play')
  }
  return results
}
