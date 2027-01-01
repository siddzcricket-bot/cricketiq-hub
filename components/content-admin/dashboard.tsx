import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'
import {
  base,
  filters,
  href,
  label,
  noun,
  rpcFilters,
  type Kind,
  type CmsList,
  type CmsSummary,
  type CmsRow,
  type Filters,
} from '@/features/content-admin/model'
import { first, type RawParams } from '@/features/admin/list-params'
import { Metric, button, primary } from '@/components/auction/ui'
import {
  CalendarDays,
  ClipboardList,
  Copy,
  History,
  ListChecks,
  Plus,
  Trash2,
  UploadCloud,
  ShieldCheck,
} from 'lucide-react'
import ImportWorkspace from './import-workspace'
import RecordTable from './record-table'
import RecordForm from './record-form'
import FilterForm from './filters'
import CalendarCoverage from './calendar'
import { ImportHistory, Activity, Duplicates } from './management-pages'

const nav = [
  ['', 'All records', ListChecks],
  ['import', 'Bulk import', UploadCloud],
  ['imports', 'Import history', History],
  ['duplicates', 'Duplicate review', Copy],
  ['trash', 'Trash', Trash2],
  ['activity', 'Activity log', ClipboardList],
  ['quality', 'Content quality', ShieldCheck],
] as const
function Nav({ kind, section, trash }: { kind: Kind; section: string; trash: boolean }) {
  return (
    <nav
      className="flex flex-wrap gap-2 rounded-xl border border-navy-700 bg-navy-900 p-2"
      aria-label={label(kind) + ' management'}
    >
      {nav.map(([slug, text, Icon]) => {
        const active = trash ? slug === 'trash' : slug === section
        return (
          <Link
            key={slug}
            className={
              'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ' +
              (active
                ? 'bg-blue-500/15 text-blue-400'
                : 'text-ink-400 hover:bg-navy-800 hover:text-ink-100')
            }
            aria-current={active ? 'page' : undefined}
            href={base(kind) + (slug === 'trash' ? '?view=trash' : slug ? '/' + slug : '')}
          >
            <Icon size={16} />
            {slug === '' ? (kind === 'guess' ? 'All hints' : 'All events') : text}
          </Link>
        )
      })}
    </nav>
  )
}
export default async function ContentDashboard({
  kind,
  section,
  promise,
}: {
  kind: Kind
  section: string
  promise: Promise<RawParams>
}) {
  const { supabase: db } = await requireAdmin(),
    p = await promise
  if (
    !['', 'new', 'edit', 'import', 'imports', 'activity', 'duplicates', 'quality'].includes(section)
  )
    notFound()
  const result = await db.rpc('admin_cms_summary', { k: kind })
  if (result.error)
    return (
      <main className="mx-auto max-w-6xl p-5">
        <Link href="/admin" className={button}>
          ← Admin Dashboard
        </Link>
        <p role="alert" className="mt-4 rounded-xl border border-red-500/40 p-4 text-status-error">
          Content management unavailable: {result.error.message}. Check migration
          0021_content_management.sql.
        </p>
      </main>
    )
  const summary = result.data as CmsSummary
  let f: Filters
  try {
    f = filters(p)
  } catch (e) {
    return (
      <main className="mx-auto max-w-6xl p-5">
        <p className="text-status-error" role="alert">
          {String(e)}
        </p>
        <Link className={button} href={base(kind)}>
          Reset Filters
        </Link>
      </main>
    )
  }
  let body
  if (section === 'import') body = <ImportWorkspace kind={kind} />
  else if (section === 'imports') body = <ImportHistory kind={kind} db={db} p={p} />
  else if (section === 'activity') body = <Activity kind={kind} db={db} p={p} />
  else if (section === 'duplicates') body = <Duplicates kind={kind} db={db} />
  else if (section === 'quality')
    body = (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href={base(kind) + '?quality=missing_source'}>
            <Metric label="Missing Sources" value={summary.missingSource} />
          </Link>
          {kind === 'guess' ? (
            <Link href={base(kind) + '?quality=few_hints'}>
              <Metric
                label="Players with Fewer Than 3 Published Hints"
                value={summary.fewHints ?? 0}
              />
            </Link>
          ) : (
            <Link href={base(kind) + '?quality=missing_description'}>
              <Metric label="Missing Descriptions" value={summary.missingDescription} />
            </Link>
          )}
          <Link href={base(kind) + '?status=draft'}>
            <Metric label="Drafts" value={summary.drafts} />
          </Link>
        </div>
        {kind === 'history' && <CalendarCoverage summary={summary} />}
        <Duplicates db={db} kind={kind} />
      </>
    )
  else if (section === 'new' || section === 'edit') {
    let record: CmsRow | undefined
    if (section === 'edit') {
      const id = first(p.id)
      if (!/^[1-9]\d{0,14}$/.test(id)) notFound()
      const r = await db.rpc('admin_cms_list', {
        k: kind,
        p: rpcFilters(filters({})),
        p_sort: 'id',
        p_dir: 'asc',
        p_offset: 0,
        p_limit: 1,
        p_ids: [Number(id)],
      })
      if (r.error) throw Error(r.error.message)
      record = (r.data as CmsList).rows[0]
      if (!record) notFound()
    }
    body = (
      <RecordForm
        kind={kind}
        record={record}
        initial={
          kind === 'guess' && !record
            ? {
                title: first(p.player),
                country: first(p.country),
                era: first(p.era) || 'Modern',
                role: first(p.role) || 'Other',
              }
            : undefined
        }
        countries={summary.countries ?? []}
        eras={summary.eras ?? []}
      />
    )
  } else {
    const r = await db.rpc('admin_cms_list', {
      k: kind,
      p: rpcFilters(f),
      p_sort: f.sort,
      p_dir: f.dir,
      p_offset: (f.page - 1) * 20,
      p_limit: 20,
    })
    if (r.error) throw Error(r.error.message)
    const data = r.data as CmsList
    const cards: [string, number, Partial<Filters>][] = [
      ['All active', summary.active, {}],
      ['Published', summary.published, { status: 'published' }],
      ['Drafts', summary.drafts, { status: 'draft' }],
      ['Trash', summary.trash, { view: 'trash' }],
    ]
    body = (
      <>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {kind === 'guess' && <Metric label="Unique Players" value={summary.players ?? 0} />}
          {cards.map(([l, n, patch]) => (
            <Link key={l} href={href(kind, filters({}), patch)}>
              <Metric label={l + ' ' + noun(kind)} value={n} />
            </Link>
          ))}
        </div>
        {kind === 'history' && (
          <Link className={button} href="/admin/history/quality">
            <CalendarDays size={16} /> Annual Calendar Coverage
          </Link>
        )}
        <FilterForm kind={kind} f={f} summary={summary} />
        <RecordTable key={JSON.stringify(f)} kind={kind} f={f} data={data} />
      </>
    )
  }
  return (
    <main className="mx-auto max-w-[1500px] p-4 sm:p-6 space-y-4">
      <Link className="text-sm cricket-inline-action text-blue-400" href="/admin">
        ← Admin dashboard
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{label(kind)} CMS</h1>
          <p className="text-sm text-ink-400">
            {kind === 'guess'
              ? 'Manage individual clues, players and difficulty levels.'
              : 'Manage cricket history, publishing and calendar coverage.'}
          </p>
        </div>
        <Link className={primary} href={base(kind) + '/new'}>
          <Plus size={16} /> {kind === 'guess' ? 'Add hint' : 'Add event'}
        </Link>
      </header>
      <Nav kind={kind} section={section} trash={!section && f.view === 'trash'} />
      {first(p.notice) === 'saved' && (
        <p role="status" className="text-status-success">
          Record saved successfully.
        </p>
      )}
      {body}
    </main>
  )
}
