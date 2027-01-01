'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Eye, Users, TrendingUp, Download } from 'lucide-react'
import { type Analytics as Data } from '@/features/contributor/data'
import { downloadCsv } from '@/features/rooms/auction'
import { Metric, panel, field, button } from '@/components/auction/ui'

// All totals arrive already scoped by the database. Client filters affect only the table.
export default function Analytics({
  data,
  from,
  to,
  admin = false,
}: {
  data: Data
  from: string
  to: string
  admin?: boolean
}) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [author, setAuthor] = useState('')
  const [sort, setSort] = useState('views')
  const [page, setPage] = useState(0)
  const rows = useMemo(
    () =>
      data.articles
        .filter(
          (a) =>
            (!q || a.title.toLowerCase().includes(q.toLowerCase())) &&
            (!status || a.status === status) &&
            (!category || a.category === category) &&
            (!author || a.author === author),
        )
        .sort((a, b) =>
          sort === 'least'
            ? a.views - b.views
            : sort === 'total'
              ? b.view_count - a.view_count
              : sort === 'newest'
                ? b.created_at.localeCompare(a.created_at)
                : sort === 'oldest'
                  ? a.created_at.localeCompare(b.created_at)
                  : sort === 'published'
                    ? (b.published_at ?? '').localeCompare(a.published_at ?? '')
                    : b.views - a.views,
        ),
    [data, q, status, category, author, sort],
  )
  const max = Math.max(1, ...data.daily.map((d) => d.views)),
    growth = data.previousViews
      ? Math.round(((data.periodViews - data.previousViews) / data.previousViews) * 100)
      : null
  const categoryViews = Object.entries(
    data.articles.reduce<Record<string, number>>(
      (all, a) => ({ ...all, [a.category]: (all[a.category] ?? 0) + Number(a.views) }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1])
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1))
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Article Analytics</h2>
          <p className="text-sm text-ink-400">
            Tracked from {from} through {to} · IST
          </p>
        </div>
        <form className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-ink-400">
            From
            <input type="date" name="from" defaultValue={from} className={field + ' block'} />
          </label>
          <label className="text-xs text-ink-400">
            To
            <input type="date" name="to" defaultValue={to} className={field + ' block'} />
          </label>
          <button className={button}>Apply Dates</button>
        </form>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Metric label="Lifetime Views" value={Number(data.totalViews).toLocaleString('en-IN')} />
        <Metric label="Period Views" value={Number(data.periodViews).toLocaleString('en-IN')} />
        <Metric
          label="Approx. Unique Readers"
          value={Number(data.readers).toLocaleString('en-IN')}
        />
        <Metric
          label="Average Views / Article"
          value={data.articles.length ? Math.round(data.periodViews / data.articles.length) : 0}
        />
        <Metric
          label="Period Growth"
          value={growth === null ? '—' : growth + '%'}
          color={growth !== null && growth < 0 ? 'text-status-error' : 'text-status-success'}
        />
      </div>
      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-bold">
            <TrendingUp size={18} /> Daily Views
          </h3>
          <div
            className="mt-4 flex h-40 items-end gap-px overflow-hidden"
            role="img"
            aria-label="Daily Article View Bar Chart"
          >
            {data.daily.map((d) => (
              <div
                title={d.date + ': ' + d.views + ' views'}
                key={d.date}
                className="min-w-[1px] flex-1 rounded-t bg-blue-500"
                style={{ height: Math.max(1, (100 * d.views) / max) + '%' }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-ink-400">
            <span>{from}</span>
            <span>{to}</span>
          </div>
        </section>
        <section className={panel}>
          <h3 className="font-bold">Views by Category</h3>
          <div className="mt-3 space-y-2">
            {categoryViews.slice(0, 8).map(([name, views]) => (
              <div key={name}>
                <div className="flex justify-between gap-2 text-sm">
                  <span>{name}</span>
                  <b>{views}</b>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-navy-700">
                  <div
                    className="h-full rounded-full bg-orange-500"
                    style={{
                      width: (data.periodViews ? (100 * views) / data.periodViews : 0) + '%',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className={panel + ' space-y-3'}>
        <h3 className="font-bold">Article Performance</h3>
        <div className="flex flex-wrap gap-2">
          <input
            placeholder="Search title"
            aria-label="Search Title"
            className={field}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(0)
            }}
          />
          <select
            className={field}
            aria-label="Publication Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
            }}
          >
            <option value="">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select
            className={field}
            aria-label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value)
              setPage(0)
            }}
          >
            <option value="">All Categories</option>
            {[...new Set(data.articles.map((a) => a.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {admin && (
            <select
              className={field}
              value={author}
              onChange={(e) => {
                setAuthor(e.target.value)
                setPage(0)
              }}
            >
              <option value="">All Authors</option>
              {[...new Set(data.articles.map((a) => a.author))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
          <select
            className={field}
            aria-label="Sort"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value)
              setPage(0)
            }}
          >
            <option value="views">Most Period Views</option>
            <option value="least">Least Period Views</option>
            <option value="total">Lifetime Views</option>
            <option value="newest">Newest Created</option>
            <option value="oldest">Oldest Created</option>
            <option value="published">Recently Published</option>
          </select>
          <button
            className={button}
            onClick={() =>
              downloadCsv('article-analytics.csv', [
                [
                  'Title',
                  'Author',
                  'Category',
                  'Status',
                  'Period views',
                  'Unique readers',
                  'Lifetime views',
                  'Created',
                  'Published',
                ],
                ...rows.map((a) => [
                  a.title,
                  a.author,
                  a.category,
                  a.status,
                  a.views,
                  a.readers,
                  a.view_count,
                  a.created_at,
                  a.published_at,
                ]),
              ])
            }
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-xs text-ink-400">
              <tr>
                {[
                  'Title',
                  'Category',
                  'Status',
                  'Period views',
                  'Readers',
                  'Lifetime views',
                  'Published',
                ].map((t) => (
                  <th key={t} className="p-3">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(currentPage * 20, currentPage * 20 + 20).map((a) => (
                <tr className="border-b border-navy-700" key={a.id}>
                  <td className="p-3 font-medium">
                    {a.status === 'published' ? (
                      <Link href={'/articles/' + a.slug}>{a.title}</Link>
                    ) : (
                      a.title
                    )}
                    {admin && <p className="text-xs text-ink-400">{a.author}</p>}
                  </td>
                  <td className="p-3">{a.category}</td>
                  <td className="p-3 capitalize">{a.status}</td>
                  <td className="p-3">
                    <Eye size={13} className="inline" /> {a.views}
                  </td>
                  <td className="p-3">
                    <Users size={13} className="inline" /> {a.readers}
                  </td>
                  <td className="p-3">{a.view_count}</td>
                  <td className="p-3">{a.published_at?.slice(0, 10) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="p-6 text-center text-ink-400">No articles match.</p>}
        </div>
        <div className="flex justify-between text-sm">
          <button
            className={button}
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <span className="self-center">
            {rows.length} articles · Page {currentPage + 1} of{' '}
            {Math.max(1, Math.ceil(rows.length / 20))}
          </span>
          <button
            className={button}
            disabled={(currentPage + 1) * 20 >= rows.length}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  )
}
