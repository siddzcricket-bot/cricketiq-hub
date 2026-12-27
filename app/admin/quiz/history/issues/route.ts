import { requireAdmin } from '@/features/admin/auth'
import { validId } from '@/features/admin/quiz-list-params'
import { toQuizCsv } from '@/features/admin/quiz-import-validation'

export async function GET(request: Request) {
  const { supabase } = await requireAdmin()
  const id = new URL(request.url).searchParams.get('batch') ?? ''
  if (!validId(id)) return new Response('Invalid batch ID', { status: 400 })
  const rows: string[][] = [['CSV line', 'Question', 'Outcome', 'Reason']]
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from('quiz_import_rows')
      .select('csv_line,question_text,outcome,message')
      .eq('batch_id', id)
      .neq('outcome', 'imported')
      .order('csv_line')
      .range(offset, offset + 499)
    if (error) return new Response(error.message, { status: 500 })
    rows.push(
      ...(data ?? []).map((row) => [
        String(row.csv_line),
        row.question_text,
        row.outcome,
        row.message,
      ]),
    )
    if (!data || data.length < 500) break
  }
  return new Response('\uFEFF' + toQuizCsv(rows[0], rows.slice(1)), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="quiz-batch-${id}-errors.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
