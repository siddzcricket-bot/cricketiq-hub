import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { reviewAccess, moderateRevision } from '@/features/contributor/actions'
import { type Submission } from '@/features/contributor/data'
import ArticleBody from '@/components/articles/article-body'
import { panel, field, button, primary } from '@/components/auction/ui'
import ConfirmButton from '@/components/admin/confirm-button'
async function Content({
  params,
}: {
  params: Promise<{ tab?: string; q?: string; status?: string; page?: string }>
}) {
  const { supabase: s } = await requireAdmin(),
    p = await params,
    tab = ['requests', 'review', 'activity'].includes(p.tab ?? '') ? p.tab! : 'review',
    page = Math.max(1, Math.min(10000, Number(p.page) || 1)),
    limit = 20,
    from = (page - 1) * limit
  const status = p.status ?? '',
    q = (p.q ?? '')
      .slice(0, 100)
      .replace(/[%_,()*]/g, ' ')
      .trim()
  let review = s
    .from('article_submissions')
    .select('*', { count: 'exact' })
    .order('updated_at', { ascending: false })
    .range(from, from + limit - 1)
  if (status) review = review.eq('status', status)
  else review = review.in('status', ['submitted', 'in_review'])
  if (q) review = review.ilike('content->>title', '%' + q + '%')
  let requests = s
    .from('contributor_access')
    .select('*', { count: 'exact' })
    .order('requested_at', { ascending: false })
    .range(from, from + limit - 1)
  if (status) requests = requests.eq('status', status)
  const [r, a, l, pending, waiting] = await Promise.all([
    tab === 'review' ? review : Promise.resolve({ data: [], count: 0, error: null }),
    tab === 'requests' ? requests : Promise.resolve({ data: [], count: 0, error: null }),
    tab === 'activity'
      ? s
          .from('editorial_activity')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .range(from, from + limit - 1)
      : Promise.resolve({ data: [], count: 0, error: null }),
    s
      .from('contributor_access')
      .select('user_id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    s
      .from('article_submissions')
      .select('id', { count: 'exact', head: true })
      .in('status', ['submitted', 'in_review']),
  ])
  const ids = [
    ...new Set(
      [
        ...(r.data ?? []).map((x) => x.author_id),
        ...(a.data ?? []).map((x) => x.user_id),
        ...(l.data ?? []).flatMap((x) => [x.actor_id, x.author_id]),
      ].filter(Boolean),
    ),
  ]
  const { data: profiles } = ids.length
    ? await s.from('profiles').select('id,display_name').in('id', ids)
    : { data: [] }
  const name = (id: string) =>
    profiles?.find((x) => x.id === id)?.display_name ?? id ?? 'Deleted account'
  const total = tab === 'review' ? r.count : tab === 'requests' ? a.count : l.count
  const href = (n: number) =>
    '/admin/contributors?' + new URLSearchParams({ tab, status, q, page: String(n) })
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-black">Editorial moderation</h1>
        <p className="text-ink-400">
          {pending.count ?? 0} access requests · {waiting.count ?? 0} articles awaiting review
        </p>
      </header>
      <nav className="flex flex-wrap gap-2">
        {[
          ['review', 'Article review'],
          ['requests', 'Contributor requests'],
          ['activity', 'Moderation history'],
        ].map(([t, label]) => (
          <Link
            className={t === tab ? primary : button}
            key={t}
            href={'/admin/contributors?tab=' + t}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab !== 'activity' && (
        <form className={panel + ' flex flex-wrap gap-2'}>
          <input type="hidden" name="tab" value={tab} />
          {tab === 'review' && (
            <input className={field} name="q" placeholder="Search article title" defaultValue={q} />
          )}
          <select className={field} name="status" defaultValue={status}>
            <option value="">{tab === 'review' ? 'Awaiting review' : 'All requests'}</option>
            {(tab === 'review'
              ? ['submitted', 'in_review', 'changes_requested', 'rejected', 'approved', 'draft']
              : ['pending', 'approved', 'rejected', 'suspended']
            ).map((x) => (
              <option key={x} value={x}>
                {x.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
          <button className={primary}>Filter</button>
        </form>
      )}
      {tab === 'requests' &&
        (a.data ?? []).map((x) => (
          <section className={panel + ' space-y-2'} key={x.user_id}>
            <div className="flex justify-between gap-2">
              <h2 className="font-bold">{name(x.user_id)}</h2>
              <span className="capitalize text-blue-400">{x.status}</span>
            </div>
            <p className="text-sm whitespace-pre-wrap">{x.introduction}</p>
            <p className="text-sm text-ink-400">Interests: {x.interests || '—'}</p>
            {x.sample && (
              <details>
                <summary>Sample writing</summary>
                <p className="whitespace-pre-wrap text-sm">{x.sample}</p>
              </details>
            )}
            <form className="flex flex-wrap items-end gap-2" action={reviewAccess}>
              <input type="hidden" name="user" value={x.user_id} />
              <label className="grow text-sm">
                Feedback
                <textarea
                  name="feedback"
                  className={field + ' block w-full'}
                  defaultValue={x.feedback}
                />
              </label>
              <ConfirmButton
                className={primary}
                name="decision"
                value="approved"
                message="Approve contributor access?"
              >
                Approve
              </ConfirmButton>
              <ConfirmButton
                className={button}
                name="decision"
                value="rejected"
                message="Reject access? A reason is required."
              >
                Reject
              </ConfirmButton>
              <ConfirmButton
                className={button}
                name="decision"
                value="suspended"
                message="Suspend contributor access? Existing published articles remain public."
              >
                Suspend
              </ConfirmButton>
            </form>
          </section>
        ))}
      {tab === 'review' &&
        ((r.data ?? []) as Submission[]).map((x) => (
          <section key={x.id} className={panel + ' space-y-3'}>
            <div className="flex justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{x.content.title || 'Untitled'}</h2>
                <p className="text-sm text-ink-400">
                  {name(x.author_id)} ·{' '}
                  {x.article_id ? 'Revision of published article' : 'New article'} · v{x.version}
                </p>
              </div>
              <span className="capitalize text-blue-400">{x.status.replaceAll('_', ' ')}</span>
            </div>
            <p>{x.content.summary}</p>
            <details className="rounded border border-navy-700 p-3">
              <summary className="font-semibold">Read revision</summary>
              <div className="mt-3">
                <ArticleBody markdown={x.content.body_markdown ?? ''} />
              </div>
              <p className="mt-3 text-xs text-ink-400">
                Slug: {x.content.slug} · Cover: {x.content.cover_image_url || 'None'} · SEO:{' '}
                {x.content.seo_title || 'Default'}
              </p>
            </details>
            {['submitted', 'in_review'].includes(x.status) && (
              <form action={moderateRevision} className="space-y-2">
                <input type="hidden" name="id" value={x.id} />
                <input type="hidden" name="version" value={x.version} />
                <label className="block text-sm">
                  Review feedback
                  <textarea name="feedback" className={field + ' block w-full'} />
                </label>
                <div className="flex flex-wrap gap-2">
                  {x.status === 'submitted' && (
                    <ConfirmButton
                      name="decision"
                      value="in_review"
                      className={button}
                      message="Mark this article as under review?"
                    >
                      Start review
                    </ConfirmButton>
                  )}
                  <ConfirmButton
                    name="decision"
                    value="approved"
                    className={primary}
                    message="Approve and publish this revision?"
                  >
                    Approve & publish
                  </ConfirmButton>
                  <ConfirmButton
                    name="decision"
                    value="changes_requested"
                    className={button}
                    message="Return the article for changes? Provide feedback."
                  >
                    Request changes
                  </ConfirmButton>
                  <ConfirmButton
                    name="decision"
                    value="rejected"
                    className={button}
                    message="Reject this revision? Provide feedback."
                  >
                    Reject
                  </ConfirmButton>
                </div>
              </form>
            )}
          </section>
        ))}
      {tab === 'activity' &&
        (l.data ?? []).map((x) => (
          <details className={panel} key={x.id}>
            <summary className="font-semibold capitalize">
              {x.action.replaceAll('_', ' ')} · {name(x.actor_id)} ·{' '}
              {new Date(x.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </summary>
            <p className="mt-2 text-sm text-ink-400">
              Author: {name(x.author_id)} · {x.feedback}
            </p>
            {x.snapshot && (
              <div className="mt-2">
                <b>{x.snapshot.title}</b>
                <p className="whitespace-pre-wrap text-sm max-h-64 overflow-auto">
                  {x.snapshot.body_markdown}
                </p>
              </div>
            )}
          </details>
        ))}
      {!total && <p className={panel + ' text-center text-ink-400'}>No results to display.</p>}
      <div className="flex justify-between">
        {page > 1 ? (
          <Link className={button} href={href(page - 1)}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span>
          {total ?? 0} records · Page {page}
        </span>
        {page * limit < (total ?? 0) && (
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
  searchParams: Promise<{ tab?: string; q?: string; status?: string; page?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <Link href="/admin">← Dashboard</Link>
      <Suspense fallback="Loading moderation…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
