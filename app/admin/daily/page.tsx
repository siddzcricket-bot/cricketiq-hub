import { Suspense } from 'react'
import { connection } from 'next/server'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { analyticsDates } from '@/features/contributor/data'
import { todayInIndia } from '@/features/history/data'
import { panel, button, field } from '@/components/auction/ui'
import ScheduleForm from './schedule-form'
type Row = {
  challenge_date: string
  difficulty: string | null
  category_id: number | null
  manual_ids: number[]
  locked: boolean
  question_count: number
  participants: number
  completed: number
  average_score: number | null
}
async function Content({ params }: { params: Promise<{ from?: string; to?: string }> }) {
  await connection()
  const { supabase } = await requireAdmin(),
    p = await params,
    today = todayInIndia(),
    defaultEnd = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10)
  const { from, to } = analyticsDates(p.from ?? today, p.to ?? defaultEnd)
  const [r, c] = await Promise.all([
    supabase.rpc('admin_daily_overview', { p_from: from, p_to: to }),
    supabase.from('quiz_categories').select('id,name').eq('is_active', true).order('name'),
  ])
  if (r.error || c.error)
    return (
      <div className={panel + ' text-status-error'}>
        {r.error?.message ?? c.error?.message} · Check migration 0022.
      </div>
    )
  const categories = c.data ?? [],
    rows = (r.data ?? []) as Row[]
  return (
    <div className="space-y-4">
      <ScheduleForm today={today} categories={categories} />
      <section className={panel + ' space-y-3'}>
        <h2 className="font-bold">Challenge Calendar</h2>
        <form className="flex flex-wrap items-end gap-2">
          <label>
            From
            <input name="from" type="date" defaultValue={from} className={field + ' block'} />
          </label>
          <label>
            To
            <input name="to" type="date" defaultValue={to} className={field + ' block'} />
          </label>
          <button className={button}>Filter</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-navy-700">
                {[
                  'Date',
                  'Category',
                  'Difficulty',
                  'Mode',
                  'Status',
                  'Questions',
                  'Started',
                  'Completed',
                  'Average score',
                ].map((t) => (
                  <th className="p-2" key={t}>
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr className="border-b border-navy-700" key={r.challenge_date}>
                  <td className="p-2">{r.challenge_date}</td>
                  <td>{categories.find((c) => c.id === r.category_id)?.name ?? 'All'}</td>
                  <td>{r.difficulty ?? 'Mixed'}</td>
                  <td>{r.manual_ids.length ? 'Manual' : 'Automatic'}</td>
                  <td>{r.locked ? 'Locked' : 'Scheduled'}</td>
                  <td>{r.question_count}</td>
                  <td>{r.participants}</td>
                  <td>{r.completed}</td>
                  <td>{r.average_score ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="text-ink-400">
            No challenges in this range yet. Automatic challenges are generated on first play.
          </p>
        )}
      </section>
    </div>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <Link href="/admin" className="text-blue-400 cricket-inline-action">
        ← Admin dashboard
      </Link>
      <h1 className="text-3xl font-black">Daily Cricket Challenge</h1>
      <Suspense fallback={<p>Loading schedule…</p>}>
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
