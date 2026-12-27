import Link from 'next/link'
import { connection } from 'next/server'
import {
  base,
  href,
  HISTORY_CATEGORIES,
  HINT_DIFFICULTIES,
  type Kind,
  type Filters,
  type CmsSummary,
} from '@/features/content-admin/model'
import { istQuickDates } from '@/features/admin/quiz-dates'
import { button, primary, field, panel } from '@/components/auction/ui'

function Select({
  name,
  title,
  values,
  value,
}: {
  name: string
  title: string
  values: readonly string[]
  value: string
}) {
  return (
    <label className="text-xs font-medium text-ink-400">
      {title}
      <select className={field + ' mt-1 block w-full'} name={name} defaultValue={value}>
        <option value="">All</option>
        {[...new Set([...values, ...(value ? [value] : [])])].sort().map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
export default async function FilterForm({
  kind,
  f,
  summary,
}: {
  kind: Kind
  f: Filters
  summary: CmsSummary
}) {
  await connection()
  const quick = istQuickDates(new Date())
  return (
    <form action={base(kind)} className={panel + ' space-y-3'}>
      <input type="hidden" name="view" value={f.view} />
      <input type="hidden" name="sort" value={f.sort} />
      <input type="hidden" name="dir" value={f.dir} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium text-ink-400">
          Search
          <input
            name="q"
            className={field + ' mt-1 block w-full'}
            placeholder={kind === 'guess' ? 'Player or hint' : 'Title or description'}
            defaultValue={f.q}
          />
        </label>
        <label className="text-xs font-medium text-ink-400">
          Status
          <select className={field + ' mt-1 block w-full'} name="status" defaultValue={f.status}>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </label>
        {kind === 'guess' ? (
          <>
            <label className="text-xs font-medium text-ink-400">
              Exact player name
              <input
                name="player"
                className={field + ' mt-1 block w-full'}
                defaultValue={f.player}
                placeholder="Optional exact player"
              />
            </label>
            <Select
              name="country"
              title="Country"
              values={summary.countries ?? []}
              value={f.country}
            />
            <Select name="era" title="Era" values={summary.eras ?? []} value={f.era} />
            <Select
              name="difficulty"
              title="Hint difficulty"
              values={HINT_DIFFICULTIES}
              value={f.difficulty}
            />
            <Select
              name="role"
              title="Playing role (internal)"
              values={summary.roles ?? []}
              value={f.role}
            />
          </>
        ) : (
          <>
            <Select
              name="category"
              title="Category"
              values={HISTORY_CATEGORIES}
              value={f.category}
            />
            <label className="text-xs font-medium text-ink-400">
              Event month
              <select className={field + ' mt-1 block w-full'} name="month" defaultValue={f.month}>
                <option value="">All months</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
                      new Date(Date.UTC(2000, i, 1)),
                    )}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-ink-400">
              Event day
              <input
                name="day"
                type="number"
                className={field + ' mt-1 block w-full'}
                min={1}
                max={31}
                defaultValue={f.day}
              />
            </label>
            <label className="text-xs font-medium text-ink-400">
              Event year
              <input
                name="year"
                type="number"
                min={1000}
                max={9999}
                className={field + ' mt-1 block w-full'}
                defaultValue={f.year}
              />
            </label>
          </>
        )}
        <label className="text-xs font-medium text-ink-400">
          Import batch ID
          <input
            name="batch"
            className={field + ' mt-1 block w-full'}
            placeholder="ID or none"
            defaultValue={f.batch}
          />
        </label>
        <label className="text-xs font-medium text-ink-400">
          Quality
          <select name="quality" className={field + ' mt-1 block w-full'} defaultValue={f.quality}>
            <option value="">Any</option>
            <option value="missing_source">Missing source</option>
            {kind === 'guess' ? (
              <option value="few_hints">Fewer than 3 published hints</option>
            ) : (
              <option value="missing_description">Missing description</option>
            )}
          </select>
        </label>
      </div>
      <div className="border-t border-navy-700 pt-3">
        <h3 className="text-sm font-bold">Added date &amp; time (IST)</h3>
        <div className="grid gap-3 mt-2 sm:grid-cols-4">
          {(
            [
              ['fromDate', 'From date', 'date'],
              ['fromTime', 'From time', 'time'],
              ['toDate', 'To date', 'date'],
              ['toTime', 'To time', 'time'],
            ] as const
          ).map(([key, l, t]) => (
            <label key={key} className="text-xs text-ink-400">
              {l}
              <input
                name={key}
                type={t}
                step={t === 'time' ? 1 : undefined}
                className={field + ' mt-1 block w-full'}
                defaultValue={f[key]}
              />
            </label>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {quick.map((q) => (
            <Link
              className={button}
              key={q.label}
              href={href(kind, f, {
                fromDate: q.fromDate,
                toDate: q.toDate,
                fromTime: '',
                toTime: '',
                page: 1,
              })}
            >
              {q.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <button className={primary}>Apply filters</button>
        <Link href={base(kind) + (f.view === 'trash' ? '?view=trash' : '')} className={button}>
          Clear
        </Link>
      </div>
    </form>
  )
}
