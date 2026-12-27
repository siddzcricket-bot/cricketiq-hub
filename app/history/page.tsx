import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import Link from 'next/link'
import { connection } from 'next/server'
import {
  historyForDate,
  historyPage,
  todayInIndia,
  HISTORY_CATEGORIES,
} from '@/features/history/data'
import AdSlot from '@/components/ads/ad-slot'
import EventCard from '@/components/history/event-card'
import { field, button, primary } from '@/components/auction/ui'
async function Content({
  params,
}: {
  params: Promise<{ date?: string; all?: string; q?: string; category?: string; page?: string }>
}) {
  // Today's date must be calculated at request time, not in the prerendered shell.
  // Page already wraps this component in Suspense, so the header can render immediately.
  await connection()
  const p = await params,
    all = p.all === '1',
    date = /^\d{4}-\d{2}-\d{2}$/.test(p.date ?? '') ? p.date! : todayInIndia(),
    page = Math.max(1, Math.min(10000, Number(p.page) || 1)),
    category = p.category ?? '',
    q = p.q ?? ''
  const result = all
    ? await historyPage(page, category, q)
    : {
        events: (await historyForDate(date)).filter(
          (e) =>
            (!category || e.category === category) &&
            (!q || e.title.toLowerCase().includes(q.toLowerCase())),
        ),
        total: 0,
      }
  const href = (n: number) =>
    '/history?' + new URLSearchParams({ all: '1', q, category, page: String(n) })
  return (
    <>
      <form className="flex flex-wrap gap-2">
        <input
          type="date"
          name="date"
          aria-label="Choose date"
          defaultValue={date}
          className={field}
        />
        {all && <input type="hidden" name="all" value="1" />}
        <input name="q" placeholder="Search events" defaultValue={q} className={field} />
        <select name="category" defaultValue={category} className={field}>
          <option value="">All categories</option>
          {HISTORY_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className={primary}>Filter</button>
        <Link href="/history" className={button}>
          Today
        </Link>
        <Link href="/history?all=1" className={button}>
          All events
        </Link>
      </form>
      <h2 className="text-xl font-bold">
        {all
          ? 'All published history'
          : 'On ' +
            new Date(date + 'T12:00:00Z').toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'long',
              timeZone: 'Asia/Kolkata',
            })}
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        {result.events.map((e) => (
          <EventCard key={e.id} event={e} />
        ))}
      </div>
      {!result.events.length && (
        <p className="rounded-xl border border-navy-700 p-5 text-ink-400">
          No published events match this date or filter yet.
        </p>
      )}
      {result.events.length > 0 && <AdSlot placement="history" />}
      {all && (
        <div className="flex justify-between">
          {page > 1 ? (
            <Link className={button} href={href(page - 1)}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          {page * 24 < result.total && (
            <Link className={button} href={href(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string
    all?: string
    q?: string
    category?: string
    page?: string
  }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <h1 className="text-4xl font-black">On This Day in Cricket</h1>
      <p className="text-ink-400">
        Explore published cricket history and milestones by calendar date.
      </p>
      <Suspense fallback="Loading events…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}

export const metadata = pageMetadata('/history')
