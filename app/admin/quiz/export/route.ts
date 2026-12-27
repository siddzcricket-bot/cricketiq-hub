// Only active admins can download answer keys. The export is generated in
// bounded pages and never cached, even when the question bank is large.
import { requireAdmin } from '@/features/admin/auth'
import { quizConditions, readBulkFilters, validId } from '@/features/admin/quiz-list-params'
import { QUIZ_IMPORT_HEADERS, toQuizCsv } from '@/features/admin/quiz-import-validation'

type ExportQuestion = {
  id: number
  question_text: string
  explanation: string
  category_id: number | null
  era: string | null
  format: string | null
  difficulty: string
  quiz_options: { id: number; option_text: string; option_order: number }[]
  quiz_answer_keys: { correct_option_id: number } | { correct_option_id: number }[] | null
}

export async function GET(request: Request) {
  const { supabase } = await requireAdmin()
  const params = new URL(request.url).searchParams
  const form = new FormData()
  for (const [key, value] of params) form.append(key, value)
  const filters = readBulkFilters(form)
  const scope = params.get('scope')
  const ids = [...new Set(params.getAll('id'))]
  if (
    !filters ||
    (scope !== 'selected' && scope !== 'matching') ||
    (scope === 'selected' && (!ids.length || ids.length > 20 || ids.some((id) => !validId(id)))) ||
    (scope === 'matching' && ids.length)
  ) {
    return new Response('Invalid export filters or selection.', { status: 400 })
  }
  const records: string[][] = []
  let cursor = 0
  while (true) {
    let query = supabase
      .from('quiz_questions')
      .select(
        'id, question_text, explanation, category_id, era, format, difficulty, quiz_options(id,option_text,option_order), quiz_answer_keys!quiz_answer_keys_question_id_fkey(correct_option_id)',
      )
      .gt('id', cursor)
      .order('id')
      .limit(250)
    for (const { column, operator, value } of quizConditions(filters))
      query = query.filter(column, operator, value)
    if (scope === 'selected') query = query.in('id', ids)
    const { data, error } = await query
    if (error) return new Response('Could not export questions: ' + error.message, { status: 500 })
    const page = (data ?? []) as unknown as ExportQuestion[]
    if (!page.length) break
    for (const row of page) {
      const key = Array.isArray(row.quiz_answer_keys)
        ? row.quiz_answer_keys[0]
        : row.quiz_answer_keys
      const options = [1, 2, 3, 4].map((order) =>
        row.quiz_options.find((option) => option.option_order === order),
      )
      const correct = options.findIndex(
        (option) => option?.id === key?.correct_option_id && option != null,
      )
      records.push([
        row.question_text,
        ...options.map((option) => option?.option_text ?? ''),
        correct >= 0 ? 'ABCD'[correct] : '',
        row.explanation,
        row.era ?? '',
        row.format ?? '',
        row.difficulty,
        String(row.category_id ?? ''),
      ])
    }
    cursor = page[page.length - 1].id
  }
  return new Response(toQuizCsv(QUIZ_IMPORT_HEADERS, records), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="cricketiq-questions.csv"',
      'Cache-Control': 'private, no-store',
    },
  })
}
