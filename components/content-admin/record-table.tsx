'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import ConfirmButton from '@/components/admin/confirm-button'
import { manageContent } from '@/features/content-admin/actions'
import {
  base,
  FILTER_KEYS,
  HINT_DIFFICULTIES,
  HISTORY_CATEGORIES,
  HINT_ROLES,
  href,
  type Kind,
  type CmsList,
  type Filters,
  type SortColumn,
} from '@/features/content-admin/model'
import { istDate, istTime } from '@/features/admin/quiz-dates'
import { button, field, Notice, panel } from '@/components/auction/ui'

export default function RecordTable({ kind, f, data }: { kind: Kind; f: Filters; data: CmsList }) {
  const [state, action, pending] = useActionState(manageContent.bind(null, kind), {})
  const [selected, setSelected] = useState<number[]>([])
  const [scope, setScope] = useState('selected')
  const [typed, setTyped] = useState('')
  const ids = data.rows.map((r) => r.id)
  const chosen = selected.filter((id) => ids.includes(id))
  const n = scope === 'matching' ? data.total : chosen.length
  const trash = f.view === 'trash'
  const safeAction = (name: string) => (name === 'purge' ? typed === 'DELETE' : true)
  const cols: [SortColumn, string][] = [
    ['title', kind === 'guess' ? 'Player' : 'Event'],
    ['content', kind === 'guess' ? 'Hint' : 'Description'],
    ...(kind === 'guess'
      ? ([
          ['country', 'Country'],
          ['era', 'Era'],
          ['difficulty', 'Hint level'],
        ] as [SortColumn, string][])
      : ([
          ['event_date', 'Event date'],
          ['category', 'Category'],
        ] as [SortColumn, string][])),
    ['is_published', 'Status'],
    ['created_at', 'Added date'],
    ['created_at', 'Added time (IST)'],
    ['import_batch_id', 'Batch'],
    ['updated_at', 'Updated'],
  ]
  const exportHref =
    base(kind) +
    '/export?' +
    new URLSearchParams({
      ...Object.fromEntries(FILTER_KEYS.map((k) => [k, f[k]])),
      scope,
      ids: scope === 'selected' ? chosen.join(',') : '',
    })
  return (
    <form action={action} className={panel + ' space-y-3'}>
      {FILTER_KEYS.map((k) => (
        <input key={k} type="hidden" name={k} value={f[k]} />
      ))}
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="expected" value={n} />
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-bold">{data.total.toLocaleString('en-IN')} Matching Records</h2>
        <select
          aria-label="Bulk Selection Scope"
          className={field}
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="selected">Selected on This Page ({chosen.length})</option>
          <option value="matching">All Matching Filters ({data.total})</option>
        </select>
        <span className="text-xs text-ink-400">{n} selected</span>
        {n > 0 && (
          <a className={button} href={exportHref}>
            Export CSV
          </a>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {(trash
          ? [
              ['restore', 'Restore as draft'],
              ['purge', 'Permanently delete'],
            ]
          : [
              ['publish', 'Publish'],
              ['unpublish', 'Unpublish'],
              ['trash', 'Move to Trash'],
            ]
        ).map(([a, l]) => (
          <ConfirmButton
            key={a}
            name="action"
            value={a}
            disabled={!n || pending || !safeAction(a)}
            className={button + (a === 'purge' || a === 'trash' ? ' text-status-error' : '')}
            message={l + ' ' + n + ' record(s)? Filters are checked again on the server.'}
            confirmText={a === 'purge' ? 'DELETE' : undefined}
          >
            {l}
          </ConfirmButton>
        ))}
        {!trash && (
          <details className="border border-navy-700 rounded-lg p-2">
            <summary className="cursor-pointer">Bulk Classification</summary>
            <div className="flex flex-wrap gap-2 pt-2">
              {kind === 'guess' ? (
                <>
                  <input name="edit_era" className={field} placeholder="Era (keep if blank)" />
                  <select name="edit_role" className={field}>
                    <option value="">Keep Role</option>
                    {HINT_ROLES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select name="edit_difficulty" className={field}>
                    <option value="">Keep Difficulty</option>
                    {HINT_DIFFICULTIES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </>
              ) : (
                <select name="edit_category" className={field}>
                  <option value="">Keep Category</option>
                  {HISTORY_CATEGORIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              <ConfirmButton
                name="action"
                value="edit"
                className={button}
                disabled={!n || pending}
                message={'Change classifications for ' + n + ' record(s)?'}
              >
                Apply
              </ConfirmButton>
            </div>
          </details>
        )}
      </div>
      {trash && (
        <label className="flex items-center gap-2 text-sm text-status-error">
          Before permanent deletion, type DELETE{' '}
          <input
            name="purge_confirmation"
            className={field}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
          />
        </label>
      )}
      {scope === 'matching' && (
        <p className="text-sm text-status-warning">
          Actions apply to every record matching the filters, including records on other pages.
        </p>
      )}
      {state.error && <Notice error>{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      <div className="overflow-x-auto">
        <table className="min-w-[1050px] w-full text-left text-sm">
          <thead className="text-ink-400">
            <tr className="border-b border-navy-700">
              <th className="p-2">
                <input
                  type="checkbox"
                  aria-label="Select All on Page"
                  checked={!!ids.length && chosen.length === ids.length}
                  onChange={(e) => setSelected(e.target.checked ? ids : [])}
                />
              </th>
              {cols.map(([col, label], i) => (
                <th key={label + i} className="p-2 whitespace-nowrap">
                  <Link
                    className="cricket-inline-action"
                    href={href(kind, f, {
                      sort: col,
                      dir: f.sort === col && f.dir === 'asc' ? 'desc' : 'asc',
                      page: 1,
                    })}
                  >
                    {label}
                    {f.sort === col ? (f.dir === 'asc' ? ' ↑' : ' ↓') : ''}
                  </Link>
                </th>
              ))}
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="border-b border-navy-700 hover:bg-navy-800/40 align-top">
                <td className="p-2">
                  <input
                    type="checkbox"
                    name="record_id"
                    value={r.id}
                    checked={chosen.includes(r.id)}
                    aria-label={'Select ' + r.title + ' #' + r.id}
                    onChange={(e) =>
                      setSelected((s) =>
                        e.target.checked ? [...s, r.id] : s.filter((id) => id !== r.id),
                      )
                    }
                  />
                </td>
                <td className="p-2 min-w-40">
                  <b>{r.title}</b>
                  {kind === 'guess' && (
                    <>
                      <Link
                        className="block text-xs text-blue-400 cricket-inline-action"
                        href={href(kind, f, {
                          q: '',
                          player: r.title,
                          country: r.country,
                          era: '',
                          page: 1,
                        })}
                      >
                        View all player hints
                      </Link>
                      {!trash && (
                        <Link
                          className="block text-xs text-blue-400 cricket-inline-action"
                          href={
                            base(kind) +
                            '/new?' +
                            new URLSearchParams({
                              player: r.title,
                              country: r.country,
                              era: r.era,
                              role: r.role,
                            })
                          }
                        >
                          Add another hint
                        </Link>
                      )}
                    </>
                  )}
                  <p className="text-xs text-ink-400">
                    #{r.id} · {r.author ?? 'Legacy / seed'}
                  </p>
                </td>
                <td className="p-2 min-w-48 max-w-72">
                  <p className="line-clamp-3">{r.content || '—'}</p>
                  {r.source_url && (
                    <a
                      className="text-xs text-blue-400 cricket-inline-action"
                      href={r.source_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Source
                    </a>
                  )}
                </td>
                {kind === 'guess' ? (
                  <>
                    <td className="p-2">{r.country}</td>
                    <td className="p-2">{r.era}</td>
                    <td className="p-2">{r.difficulty}</td>
                  </>
                ) : (
                  <>
                    <td className="p-2 whitespace-nowrap">{r.event_date}</td>
                    <td className="p-2">{r.category}</td>
                  </>
                )}
                <td className="p-2">
                  <span
                    className={
                      'rounded-full px-2 py-1 text-xs ' +
                      (r.deleted_at
                        ? 'bg-red-500/10 text-status-error'
                        : r.is_published
                          ? 'bg-emerald-500/10 text-status-success'
                          : 'bg-orange-500/10 text-status-warning')
                    }
                  >
                    {r.deleted_at ? 'Trash' : r.is_published ? 'Published' : 'Draft'}
                  </span>
                </td>
                <td className="p-2 whitespace-nowrap">{istDate(r.created_at)}</td>
                <td className="p-2 whitespace-nowrap">{istTime(r.created_at)}</td>
                <td className="p-2">
                  {r.import_batch_id ? (
                    <Link
                      className="cricket-inline-action text-blue-400"
                      href={base(kind) + '/imports?batch=' + r.import_batch_id}
                    >
                      #{r.import_batch_id}
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="p-2 whitespace-nowrap">{istDate(r.updated_at)}</td>
                <td className="p-2">
                  <div className="flex flex-wrap gap-1 min-w-40">
                    {!trash && (
                      <Link className={button} href={base(kind) + '/edit?id=' + r.id}>
                        Edit
                      </Link>
                    )}
                    {(trash
                      ? [
                          ['restore', 'Restore'],
                          ['purge', 'Delete forever'],
                        ]
                      : [
                          [
                            r.is_published ? 'unpublish' : 'publish',
                            r.is_published ? 'Unpublish' : 'Publish',
                          ],
                          ['trash', 'Delete'],
                        ]
                    ).map(([a, l]) => (
                      <ConfirmButton
                        name="rowAction"
                        value={a + ':' + r.id}
                        key={a}
                        className={
                          button + (a === 'trash' || a === 'purge' ? ' text-status-error' : '')
                        }
                        confirmText={a === 'purge' ? 'DELETE' : undefined}
                        disabled={pending || !safeAction(a)}
                        message={l + ' record #' + r.id + '?'}
                      >
                        {l}
                      </ConfirmButton>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.rows.length && (
        <p className="py-6 text-center text-ink-400">No matching records. Try changing filters.</p>
      )}
      <div className="flex items-center justify-between gap-2">
        {f.page > 1 ? (
          <Link className={button} href={href(kind, f, { page: f.page - 1 })}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span className="text-sm">
          Page {f.page} of {Math.max(1, Math.ceil(data.total / 20))}
        </span>
        {f.page * 20 < data.total ? (
          <Link className={button} href={href(kind, f, { page: f.page + 1 })}>
            Next
          </Link>
        ) : (
          <span />
        )}
      </div>
    </form>
  )
}
