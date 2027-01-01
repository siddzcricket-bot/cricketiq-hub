import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { manageTag } from '@/features/admin/actions'
import ConfirmButton from '@/components/admin/confirm-button'
import { panel, field, primary, button, Metric } from '@/components/auction/ui'
async function Content({
  params,
}: {
  params: Promise<{ q?: string; page?: string; sort?: string }>
}) {
  const { supabase: s } = await requireAdmin(),
    p = await params,
    q = (p.q ?? '').slice(0, 100).replace(/[%_,()*]/g, ' '),
    page = Math.max(1, Math.min(10000, Number(p.page) || 1)),
    sort = p.sort === 'desc' ? 'desc' : 'asc'
  let req = s
    .from('tags')
    .select('id,name,slug,article_tags(count)', { count: 'exact' })
    .order('name', { ascending: sort === 'asc' })
    .range((page - 1) * 25, page * 25 - 1)
  if (q) req = req.or('name.ilike.%' + q + '%,slug.ilike.%' + q + '%')
  const { data, error, count } = await req
  if (error) throw Error(error.message)
  const href = (n: number) => '/admin/tags?' + new URLSearchParams({ q, sort, page: String(n) })
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-black">Article Tags</h1>
      <Metric label="Matching Tags" value={count ?? 0} />
      <form action={manageTag} className={panel + ' flex flex-wrap gap-2'}>
        <input name="name" placeholder="Tag name" className={field} required />
        <input name="slug" placeholder="tag-slug" className={field} required />
        <button className={primary}>Add Tag</button>
      </form>
      <form className={panel + ' flex flex-wrap gap-2'}>
        <input name="q" defaultValue={q} placeholder="Search tags" className={field} />
        <select name="sort" defaultValue={sort} className={field}>
          <option value="asc">A–Z</option>
          <option value="desc">Z–A</option>
        </select>
        <button className={button}>Search</button>
      </form>
      {(data ?? []).map((t) => (
        <form
          action={manageTag}
          key={t.id}
          className={panel + ' flex flex-wrap items-center gap-2'}
        >
          <input type="hidden" name="id" value={t.id} />
          <input aria-label="Name" name="name" defaultValue={t.name} className={field} required />
          <input aria-label="Slug" name="slug" defaultValue={t.slug} className={field} required />
          <span className="grow text-sm text-ink-400">
            {t.article_tags?.[0]?.count ?? 0} articles
          </span>
          <button className={primary}>Save</button>
          <ConfirmButton
            className={button}
            name="action"
            value="delete"
            message="Delete this tag and its links? Articles will not be deleted."
          >
            Delete
          </ConfirmButton>
        </form>
      ))}
      <div className="flex justify-between">
        {page > 1 ? (
          <Link className={button} href={href(page - 1)}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        {page * 25 < (count ?? 0) && (
          <Link className={button} href={href(page + 1)}>
            Next
          </Link>
        )}
      </div>
    </div>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <Link href="/admin">← Dashboard</Link>
      <Suspense fallback="Loading tags…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
