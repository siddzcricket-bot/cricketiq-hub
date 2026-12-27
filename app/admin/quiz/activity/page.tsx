import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { istDate, istTime } from '@/features/admin/quiz-dates'
import { adminHref, first, pageFrom, type RawParams } from '@/features/admin/list-params'
import QuizManagementNav from '@/components/admin/quiz-management-nav'
import AdminPagination from '@/components/admin/admin-pagination'

export const metadata = {
  title: 'Quiz activity log | Admin',
  robots: { index: false, follow: false },
}
const labels: Record<string, string> = {
  create: 'Created question',
  update: 'Edited question',
  publish: 'Published',
  unpublish: 'Unpublished',
  trash: 'Moved to Trash',
  restore: 'Restored as drafts',
  purge: 'Permanently deleted',
  edit: 'Bulk classification edit',
  import_started: 'Import started',
  import_chunk: 'Import chunk saved',
  import_completed: 'Import completed',
  import_stopped: 'Import stopped',
}
const size = 30

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { supabase } = await requireAdmin()
  const raw = await searchParams
  const action = first(raw.action)
  const page = Math.min(pageFrom(raw), 1000000)
  const filter = Object.hasOwn(labels, action) ? action : ''
  let query = supabase.from('quiz_admin_activity').select('*', { count: 'exact' })
  if (filter) query = query.eq('action', filter)
  const { data, count, error } = await query
    .order('id', { ascending: false })
    .range((page - 1) * size, page * size - 1)
  return (
    <>
      <p className="text-sm text-ink-400">
        Read-only record of quiz management actions made after the tracking migration. Times are in
        IST.
      </p>
      <form
        action="/admin/quiz/activity"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-navy-700 bg-navy-900 p-4"
      >
        <label className="text-sm text-ink-400">
          Action
          <select
            name="action"
            defaultValue={filter}
            className="mt-1 block rounded-lg border border-navy-700 bg-navy-950 p-2 text-ink-100"
          >
            <option value="">All actions</option>
            {Object.entries(labels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white">
          Filter
        </button>
        <Link href="/admin/quiz/activity" className="px-2 py-2 text-sm text-blue-400">
          Reset
        </Link>
      </form>
      {error ? (
        <p role="alert" className="text-status-error">
          {error.message}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-navy-700 bg-navy-900">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-xs text-ink-400">
              <tr>
                {['Date', 'Time (IST)', 'Admin', 'Action', 'Affected', 'Details'].map((label) => (
                  <th key={label} className="px-3 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((row) => (
                <tr key={row.id} className="border-t border-navy-700 align-top">
                  <td className="whitespace-nowrap px-3 py-3">{istDate(row.created_at)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{istTime(row.created_at)}</td>
                  <td className="px-3 py-3">{row.actor_name || 'Unknown admin'}</td>
                  <td className="px-3 py-3 font-semibold">{labels[row.action] || row.action}</td>
                  <td className="px-3 py-3">
                    {Number(row.affected_count).toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-3">
                    <details>
                      <summary className="cursor-pointer text-blue-400">View details</summary>
                      <pre className="mt-2 max-w-md whitespace-pre-wrap break-all text-xs text-ink-400">
                        {JSON.stringify(row.details, null, 2)}
                      </pre>
                      {row.details?.batch_id && (
                        <Link
                          href={'/admin/quiz/history?batch=' + row.details.batch_id}
                          className="text-xs text-blue-400"
                        >
                          View import batch
                        </Link>
                      )}
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data?.length && <p className="p-8 text-center text-ink-400">No activity found.</p>}
        </div>
      )}
      <AdminPagination
        page={page}
        total={count ?? 0}
        pageSize={size}
        hrefFor={(page) => adminHref('/admin/quiz/activity', { page, action: filter })}
      />
    </>
  )
}
export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8">
      <Link href="/admin/quiz" className="text-sm text-blue-400">
        ← Question bank
      </Link>
      <h1 className="text-2xl font-extrabold">Quiz activity log</h1>
      <QuizManagementNav active="activity" />
      <Suspense fallback={<p>Loading activity…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
