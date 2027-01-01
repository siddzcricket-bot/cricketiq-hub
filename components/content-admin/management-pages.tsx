import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'
import { base, filters, rpcFilters, type Kind, type CmsList } from '@/features/content-admin/model'
import { first, type RawParams } from '@/features/admin/list-params'
import { istDate, istTime } from '@/features/admin/quiz-dates'
import { Metric, button, panel } from '@/components/auction/ui'
import BatchControls from './batch-controls'
type Db = Awaited<ReturnType<typeof requireAdmin>>['supabase']
type Batch = {
  id: number
  file_name: string
  created_by: string | null
  created_by_name: string | null
  created_at: string
  completed_at: string | null
  total_rows: number
}
type Receipt = { csv_line: number; record_label: string; outcome: string; message: string }
type ActivityRow = {
  id: number
  action: string
  affected_count: number
  actor_name: string | null
  created_at: string
  details: unknown
}
type DuplicateGroup = { records: { id: number; title: string; content: string; trash: boolean }[] }

export async function ImportHistory({ kind, db, p }: { kind: Kind; db: Db; p: RawParams }) {
  const batch = first(p.batch),
    page = Math.max(1, Math.min(10000, Number(first(p.page)) || 1))
  if (batch && !/^[1-9]\d{0,14}$/.test(batch)) notFound()
  let query = db
    .from('cms_import_batches')
    .select('*', { count: 'exact' })
    .eq('kind', kind)
    .order('created_at', { ascending: false })
    .range((page - 1) * 10, page * 10 - 1)
  if (batch) query = query.eq('id', batch)
  const { data, error, count } = await query
  if (error) throw Error(error.message)
  const batches = await Promise.all(
    ((data ?? []) as Batch[]).map(async (b) => {
      const [receipts, active] = await Promise.all([
        db.from('cms_import_rows').select('*').eq('batch_id', b.id).order('csv_line'),
        db.rpc('admin_cms_list', {
          k: kind,
          p: rpcFilters(filters({ batch: String(b.id) })),
          p_sort: 'id',
          p_dir: 'asc',
          p_offset: 0,
          p_limit: 1,
        }),
      ])
      if (receipts.error || active.error)
        throw Error(receipts.error?.message ?? active.error?.message)
      return { b, rows: (receipts.data ?? []) as Receipt[], active: (active.data as CmsList).total }
    }),
  )
  return (
    <div className="space-y-3">
      {batch && (
        <Link href={base(kind) + '/imports'} className={button}>
          All Imports
        </Link>
      )}
      {batches.map(({ b, rows, active }) => (
        <section key={b.id} className={panel + ' space-y-3'}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-bold">
                #{b.id} · {b.file_name}
              </h2>
              <p className="text-xs text-ink-400">
                {istDate(b.created_at)} · {istTime(b.created_at)} ·{' '}
                {b.created_by_name ?? b.created_by ?? 'Unknown admin'} ·{' '}
                {b.completed_at ? 'Complete' : 'Incomplete'}
              </p>
            </div>
            <Link className={button} href={base(kind) + '?batch=' + b.id}>
              Manage Batch
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Metric label="Processed" value={rows.length + '/' + b.total_rows} />
            <Metric label="Imported" value={rows.filter((r) => r.outcome === 'imported').length} />
            <Metric
              label="Duplicate"
              value={rows.filter((r) => r.outcome === 'duplicate').length}
            />
            <Metric
              label="Invalid / Failed"
              value={rows.filter((r) => ['invalid', 'failed'].includes(r.outcome)).length}
            />
          </div>
          <BatchControls kind={kind} batch={b.id} count={active} />
          <div className="flex flex-wrap gap-2">
            <a className={button} href={base(kind) + '/export?issues=' + b.id}>
              Download errors
            </a>
            <a className={button} href={base(kind) + '/export?batch=' + b.id + '&scope=matching'}>
              Export batch
            </a>
            <Link className={button} href={base(kind) + '?view=trash&batch=' + b.id}>
              Batch Trash
            </Link>
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              View Row Receipts ({rows.length})
            </summary>
            <div className="mt-2 max-h-80 overflow-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>Line</th>
                    <th>Record</th>
                    <th>Status</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.csv_line} className="border-b border-navy-700">
                      <td className="p-2">{r.csv_line}</td>
                      <td>{r.record_label}</td>
                      <td
                        className={
                          r.outcome === 'imported' ? 'text-status-success' : 'text-status-error'
                        }
                      >
                        {r.outcome}
                      </td>
                      <td>{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ))}
      {!batches.length && <p className={panel}>No matching import batches.</p>}
      {!batch && (
        <div className="flex justify-between">
          {page > 1 ? (
            <Link className={button} href={base(kind) + '/imports?page=' + (page - 1)}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          {page * 10 < (count ?? 0) && (
            <Link className={button} href={base(kind) + '/imports?page=' + (page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
export async function Activity({ kind, db, p }: { kind: Kind; db: Db; p: RawParams }) {
  const page = Math.max(1, Math.min(10000, Number(first(p.page)) || 1)),
    { data, error, count } = await db
      .from('cms_activity')
      .select('*', { count: 'exact' })
      .eq('kind', kind)
      .order('created_at', { ascending: false })
      .range((page - 1) * 20, page * 20 - 1)
  if (error) throw Error(error.message)
  return (
    <section className={panel + ' space-y-3'}>
      <h2 className="font-bold">Admin Activity Log</h2>
      {((data ?? []) as ActivityRow[]).map((r) => (
        <div className="border-b border-navy-700 pb-3" key={r.id}>
          <p className="font-semibold">
            {r.action} · {r.affected_count} records
          </p>
          <p className="text-xs text-ink-400">
            {r.actor_name ?? 'Admin'} · {istDate(r.created_at)} · {istTime(r.created_at)}
          </p>
          <details>
            <summary className="cursor-pointer text-xs">Action Details</summary>
            <pre className="whitespace-pre-wrap text-xs overflow-auto">
              {JSON.stringify(r.details, null, 2)}
            </pre>
          </details>
        </div>
      ))}
      {!data?.length && <p className="text-ink-400">No activity yet.</p>}
      <div className="flex justify-between">
        {page > 1 ? (
          <Link className={button} href={base(kind) + '/activity?page=' + (page - 1)}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        {page * 20 < (count ?? 0) && (
          <Link className={button} href={base(kind) + '/activity?page=' + (page + 1)}>
            Next
          </Link>
        )}
      </div>
    </section>
  )
}
export async function Duplicates({ kind, db }: { kind: Kind; db: Db }) {
  const { data, error } = await db.rpc('admin_cms_duplicate_review', { k: kind })
  if (error) throw Error(error.message)
  return (
    <section className={panel + ' space-y-3'}>
      <h2 className="font-bold">Possible Duplicates</h2>
      <p className="text-sm text-ink-400">
        {kind === 'guess'
          ? 'Identical player + hint pairs are blocked on import. Distinct hints for the same player are allowed. This review compares punctuation-normalized hints only within each player identity.'
          : 'Compare punctuation-normalized titles on the same historical date.'}{' '}
        Review each match; nothing is deleted automatically.
      </p>
      {((data ?? []) as DuplicateGroup[]).map((g, i) => (
        <div className="border border-navy-700 rounded-xl p-3 space-y-2" key={i}>
          {g.records.map((r) => (
            <div className="flex flex-wrap items-center gap-2" key={r.id}>
              <div className="flex-1">
                <b>
                  #{r.id} · {r.title}
                </b>
                <p className="text-sm text-ink-400">{r.content}</p>
              </div>
              <Link
                className={button}
                href={
                  r.trash
                    ? base(kind) + '?view=trash&q=' + encodeURIComponent(r.title)
                    : base(kind) + '/edit?id=' + r.id
                }
              >
                {r.trash ? 'View Trash' : 'Review record'}
              </Link>
            </div>
          ))}
        </div>
      ))}
      {!data?.length && (
        <p className="text-status-success">No normalized duplicate groups found.</p>
      )}
      <Link className={button} href={base(kind) + '/imports'}>
        Review Import Duplicate Receipts
      </Link>
    </section>
  )
}
