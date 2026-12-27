import { requireAdmin } from '@/features/admin/auth'
import {
  HEADERS,
  csvValues,
  dateCoverage,
  filters,
  rpcFilters,
  type CmsList,
  type CmsSummary,
  type Kind,
} from './model'
import { toQuizCsv } from '@/features/admin/quiz-import-validation'

function csv(
  name: string,
  headers: readonly string[],
  rows: readonly (readonly (string | number)[])[],
) {
  return new Response(toQuizCsv(headers, rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="' + name + '"',
      'Cache-Control': 'private, no-store',
    },
  })
}
export async function exportContent(kind: Kind, request: Request) {
  const { supabase } = await requireAdmin()
  try {
    const p = new URL(request.url).searchParams,
      issues = p.get('issues')
    if (issues) {
      if (!/^[1-9]\d{0,14}$/.test(issues)) return new Response('Invalid batch', { status: 400 })
      const b = await supabase
        .from('cms_import_batches')
        .select('id')
        .eq('kind', kind)
        .eq('id', issues)
        .maybeSingle()
      if (b.error || !b.data) return new Response('Batch unavailable', { status: 404 })
      const { data, error } = await supabase
        .from('cms_import_rows')
        .select('csv_line,record_label,outcome,message')
        .eq('batch_id', issues)
        .neq('outcome', 'imported')
        .order('csv_line')
      if (error) throw Error(error.message)
      return csv(
        kind + '-batch-' + issues + '-issues.csv',
        ['line', 'record', 'outcome', 'message'],
        (data ?? []).map((r) => [r.csv_line, r.record_label, r.outcome, r.message]),
      )
    }
    if (kind === 'history' && p.get('coverage') === 'missing') {
      const { data, error } = await supabase.rpc('admin_cms_summary', { k: kind })
      if (error) throw Error(error.message)
      return csv(
        'history-missing-dates.csv',
        ['month', 'day', 'published_events'],
        dateCoverage((data as CmsSummary).calendar ?? {})
          .filter((d) => !d.count)
          .map((d) => [d.day.slice(0, 2), d.day.slice(3), 0]),
      )
    }
    const f = filters(Object.fromEntries(p)),
      scope = p.get('scope') ?? 'matching',
      ids = (p.get('ids') ?? '').split(',').filter(Boolean).map(Number)
    if (
      !['matching', 'selected'].includes(scope) ||
      (scope === 'selected' &&
        (!ids.length || ids.length > 20 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)))
    )
      return new Response('Invalid selection', { status: 400 })
    const rows: string[][] = []
    // Export all filtered rows in bounded chunks, independent of the visible page.
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.rpc('admin_cms_list', {
        k: kind,
        p: rpcFilters(f),
        p_sort: 'id',
        p_dir: 'asc',
        p_offset: offset,
        p_limit: 500,
        p_ids: scope === 'selected' ? ids : null,
      })
      if (error) throw Error(error.message)
      const page = data as CmsList
      rows.push(...page.rows.map((r) => csvValues(kind, r)))
      if (page.rows.length < 500) break
    }
    return csv(kind + '-content.csv', HEADERS[kind], rows)
  } catch (e) {
    return new Response(e instanceof Error ? e.message : String(e), { status: 400 })
  }
}
