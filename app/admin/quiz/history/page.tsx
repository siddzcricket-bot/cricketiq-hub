import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { istDate, istTime } from '@/features/admin/quiz-dates'
import { adminHref, first, pageFrom, type RawParams } from '@/features/admin/list-params'
import { parseQuizFilters, quizFilterFields, validId } from '@/features/admin/quiz-list-params'
import { stopQuizImport } from '@/features/admin/quiz-actions'
import QuizManagementNav from '@/components/admin/quiz-management-nav'
import AdminPagination from '@/components/admin/admin-pagination'
import ConfirmButton from '@/components/admin/confirm-button'
import { QuizBatchControls } from '@/components/admin/quiz-management-controls'

export const metadata = {
  title: 'Quiz import history | Admin',
  robots: { index: false, follow: false },
}
const size = 20
const link = 'text-sm font-semibold text-blue-400 cricket-inline-action'
type Batch = {
  id: number
  file_name: string
  created_by_name: string | null
  total_rows: number
  valid_rows: number
  imported_count: number
  failed_count: number
  invalid_count: number
  publish_immediately: boolean
  created_at: string
  completed_at: string | null
  cancelled_at: string | null
}

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { supabase } = await requireAdmin()
  const raw = await searchParams
  const batch = first(raw.batch)
  const page = Math.min(pageFrom(raw), 1000000)
  if (batch && !validId(batch))
    return (
      <p role="alert" className="text-status-error">
        Invalid batch ID.
      </p>
    )
  let query = supabase.from('quiz_import_batches').select('*', { count: 'exact' })
  if (batch) query = query.eq('id', batch)
  const { data, count, error } = await query
    .order('id', { ascending: false })
    .range((page - 1) * size, page * size - 1)
  if (error)
    return (
      <p role="alert" className="rounded-lg bg-red-500/10 p-4 text-status-error">
        {error.message}
      </p>
    )
  const rows = (data ?? []) as Batch[]
  const counts = rows.length
    ? await supabase.rpc('admin_quiz_batch_counts', { p_ids: rows.map((row) => row.id) })
    : { data: [], error: null }
  if (counts.error)
    return (
      <p role="alert" className="text-status-error">
        {counts.error.message}
      </p>
    )
  const live = new Map<number, { active: number; trashed: number }>(
    (counts.data ?? []).map((row: { batch_id: number; active: number; trashed: number }) => [
      Number(row.batch_id),
      { active: Number(row.active), trashed: Number(row.trashed) },
    ]),
  )
  return (
    <>
      {batch && (
        <Link href="/admin/quiz/history" className={link}>
          ← All imports
        </Link>
      )}
      <p className="text-sm text-ink-400">
        Each import has its own batch ID, row receipts and exact timestamps (IST). Batches started
        before tracking was installed cannot be reconstructed.
      </p>
      {!rows.length && (
        <div className="rounded-xl border border-navy-700 p-8 text-center text-ink-400">
          No import batches found.{' '}
          <Link href="/admin/quiz/import" className={link}>
            Start an import
          </Link>
        </div>
      )}
      {rows.map((row) => {
        const id = String(row.id)
        const { active, trashed } = live.get(row.id) ?? { active: 0, trashed: 0 }
        const processed = row.imported_count + row.failed_count + row.invalid_count
        const open = !row.completed_at && !row.cancelled_at
        const exportQuery = new URLSearchParams({
          ...quizFilterFields(parseQuizFilters({ batch: id })),
          scope: 'matching',
        })
        return (
          <section key={id} className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="break-all text-lg font-bold">{row.file_name}</h2>
                <p className="text-xs text-ink-400">
                  Batch #{id} · {row.created_by_name || 'Unknown admin'} ·{' '}
                  {row.publish_immediately ? 'Publish on import' : 'Import as draft'}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  Started {istDate(row.created_at)} at {istTime(row.created_at)}
                  {(row.completed_at || row.cancelled_at) &&
                    ` · Ended ${istDate((row.completed_at || row.cancelled_at)!)} at ${istTime((row.completed_at || row.cancelled_at)!)}`}
                </p>
              </div>
              <span
                className={
                  'rounded-full px-3 py-1 text-xs font-semibold ' +
                  (open
                    ? 'bg-orange-500/10 text-status-warning'
                    : row.cancelled_at
                      ? 'bg-red-500/10 text-status-error'
                      : 'bg-emerald-500/10 text-status-success')
                }
              >
                {open ? 'Open / interrupted' : row.cancelled_at ? 'Stopped' : 'Completed'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ['Source rows', row.total_rows, ''],
                ['Imported', row.imported_count, 'text-status-success'],
                ['Failed', row.failed_count, 'text-status-error'],
                ['Invalid', row.invalid_count, 'text-status-warning'],
                ['Active now', active, 'text-blue-400'],
                ['In Trash', trashed, 'text-status-error'],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-lg border border-navy-700 bg-navy-950 p-3">
                  <p className="text-xs text-ink-400">{label}</p>
                  <p className={'text-xl font-bold ' + color}>
                    {Number(value).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-ink-400">
                <span>
                  {processed.toLocaleString('en-IN')} of {row.total_rows.toLocaleString('en-IN')}{' '}
                  rows processed
                </span>
                <span>{Math.round((processed / row.total_rows) * 100)}%</span>
              </div>
              <progress
                className="h-2 w-full accent-blue-500"
                max={row.total_rows}
                value={processed}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href={'/admin/quiz?batch=' + id} className={link}>
                View questions
              </Link>
              <Link href={'/admin/quiz?view=trash&batch=' + id} className={link}>
                View Trash
              </Link>
              {active > 0 && (
                <a href={'/admin/quiz/export?' + exportQuery} className={link}>
                  Export CSV
                </a>
              )}
              {row.failed_count + row.invalid_count > 0 && (
                <a href={'/admin/quiz/history/issues?batch=' + id} className={link}>
                  Download error report
                </a>
              )}
            </div>
            {open && (
              <form
                action={stopQuizImport}
                className="flex flex-wrap items-center gap-3 text-xs text-ink-400"
              >
                <input type="hidden" name="batch_id" value={id} />
                <ConfirmButton
                  message="Stop this import? Existing questions will be retained. You can then manage this batch."
                  className="rounded-lg border border-orange-500/50 px-3 py-2 font-semibold text-status-warning"
                >
                  Stop import
                </ConfirmButton>{' '}
                Stop an interrupted import before managing the entire batch.
              </form>
            )}
            <QuizBatchControls batch={id} count={active} open={open} />
          </section>
        )
      })}
      <AdminPagination
        page={page}
        total={count ?? 0}
        pageSize={size}
        hrefFor={(page) => adminHref('/admin/quiz/history', { batch, page })}
      />
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8">
      <Link href="/admin/quiz" className={link}>
        ← Question bank
      </Link>
      <h1 className="text-2xl font-extrabold">Quiz import history</h1>
      <QuizManagementNav active="history" />
      <Suspense fallback={<p>Loading imports…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
