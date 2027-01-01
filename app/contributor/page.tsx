import { Suspense } from 'react'
import Link from 'next/link'
import { signedIn, type Submission } from '@/features/contributor/data'
import ApplicationForm from './application-form'
import { saveAuthor, markNotifications, openRevision } from '@/features/contributor/actions'
import { panel, field, primary, button, Metric } from '@/components/auction/ui'
import { PenLine, BarChart3, Bell, BookOpen } from 'lucide-react'

export const metadata = { title: 'Contributor Studio', robots: { index: false, follow: false } }
async function Studio() {
  const { supabase: s, user, allowed } = await signedIn()
  if (!allowed) {
    const { data: access, error } = await s
      .from('contributor_access')
      .select('status,feedback')
      .eq('user_id', user.id)
      .maybeSingle()
    if (error)
      return (
        <p role="alert">
          We couldn’t load your application status. Refresh this page to try again.
        </p>
      )
    const pending = access?.status === 'pending'
    const rejected = access?.status === 'rejected'
    return (
      <section className={panel + ' mx-auto max-w-2xl space-y-5'}>
        <h1 className="text-3xl font-black">Write for CricketIQ</h1>
        <p className="text-ink-400">
          Share your analysis, match reports and cricket stories. Our editorial team reviews every
          article before publication.
        </p>
        {access && (
          <div role="status" className="rounded-lg border-l-4 border-blue-500 bg-navy-800 p-4">
            <h2 className="font-bold">
              {pending
                ? 'Application under review'
                : rejected
                  ? 'Application declined'
                  : 'Contributor access suspended'}
            </h2>
            <p className="mt-1 text-sm">
              {access.feedback ||
                (pending
                  ? 'We’ve received your application. Return here to check the editorial team’s decision.'
                  : rejected
                    ? 'You can update your application and submit it again.'
                    : 'Contact the editorial team for more information.')}
            </p>
          </div>
        )}
        {(!access || rejected) && <ApplicationForm />}
      </section>
    )
  }
  const [subs, articles, profile, notes, activity, admin] = await Promise.all([
    s
      .from('article_submissions')
      .select('*')
      .eq('author_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(100),
    s
      .from('articles')
      .select('id,title,slug,status,view_count')
      .eq('author_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(100),
    s.from('author_profiles').select('*').eq('user_id', user.id).maybeSingle(),
    s
      .from('contributor_notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
    s
      .from('editorial_activity')
      .select('id,action,feedback,created_at,submission_id,snapshot')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
    s.rpc('is_admin'),
  ])
  const isAdmin = admin.data === true
  const list = (subs.data ?? []) as Submission[],
    live = articles.data ?? []
  return (
    <div className="space-y-5">
      <header className="cricket-hero flex flex-wrap items-center justify-between gap-3 rounded-2xl p-6">
        <div>
          <h1 className="text-3xl font-black">Contributor Studio</h1>
          <p className="text-ink-400">{isAdmin ? 'Write, publish, revise and track your article reach.' : 'Write, submit, revise and track your article reach.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={primary} href="/contributor/editor">
            <PenLine size={16} /> New article
          </Link>
          <Link className={button} href="/contributor/analytics">
            <BarChart3 size={16} /> Analytics
          </Link>
          <Link className={button} href="/bookmarks">
            <BookOpen size={16} /> Bookmarks
          </Link>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric
          label="Published Articles"
          value={live.filter((a) => a.status === 'published').length}
        />
        <Metric
          label="Awaiting Review"
          value={list.filter((a) => ['submitted', 'in_review'].includes(a.status)).length}
        />
        <Metric
          label="Draft / Returned"
          value={
            list.filter((a) => ['draft', 'changes_requested', 'rejected'].includes(a.status)).length
          }
        />
        <Metric
          label="Views (Listed Articles)"
          value={live.reduce((sum, a) => sum + Number(a.view_count ?? 0), 0)}
        />
      </div>
      <section className={panel + ' space-y-3'}>
        <h2 className="text-lg font-bold">My Writing</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-ink-400">
              <tr>
                {['Title', 'Status', 'Updated', 'Review feedback', ''].map((x) => (
                  <th key={x} className="p-3">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr className="border-b border-navy-700" key={a.id}>
                  <td className="p-3 font-semibold">{a.content.title || 'Untitled draft'}</td>
                  <td className="p-3 capitalize">{a.status === 'approved' ? 'Published' : a.status.replaceAll('_', ' ')}</td>
                  <td className="p-3">
                    {new Date(a.updated_at).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </td>
                  <td className="p-3 max-w-xs text-ink-400">{a.feedback || '—'}</td>
                  <td className="p-3">
                    <Link className={button} href={'/contributor/editor?id=' + a.id}>
                      {['submitted', 'in_review'].includes(a.status) ? (isAdmin ? 'View / publish' : 'View') : 'Edit / revise'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p className="p-4 text-ink-400">No drafts yet.</p>}
        </div>
      </section>
      <section className={panel + ' space-y-2'}>
        <h2 className="font-bold">Published and Existing Articles</h2>
        {live.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy-700 p-3"
          >
            <div>
              <Link className="font-semibold" href={'/articles/' + a.slug}>
                {a.title}
              </Link>
              <p className="text-xs text-ink-400">
                {a.status} · {a.view_count} views
              </p>
            </div>
            <form action={openRevision}>
              <input type="hidden" name="article" value={a.id} />
              <button className={button}>{isAdmin ? 'Edit article' : 'Edit through review'}</button>
            </form>
          </div>
        ))}
        {!live.length && (
          <p className="text-sm text-ink-400">{isAdmin ? 'Your published articles will appear here.' : 'Your approved articles will appear here.'}</p>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panel + ' space-y-3'}>
          <h2 className="font-bold">Public Author Profile</h2>
          <p className="text-sm text-ink-400">
            Choose a public display name. Your account email will not be displayed.
          </p>
          <form action={saveAuthor} className="space-y-2">
            <label className="block text-sm">
              Public Name
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                defaultValue={profile.data?.name ?? ''}
                className={field + ' mt-1 block w-full'}
              />
            </label>
            <label className="block text-sm">
              Bio
              <textarea
                name="bio"
                maxLength={1500}
                defaultValue={profile.data?.bio ?? ''}
                className={field + ' mt-1 block w-full'}
              />
            </label>
            <label className="block text-sm">
              HTTPS Photo URL
              <input
                name="photo_url"
                type="url"
                defaultValue={profile.data?.photo_url ?? ''}
                className={field + ' mt-1 block w-full'}
              />
            </label>
            <button className={primary}>Save Profile</button>
            {profile.data && (
              <Link className={button + ' ml-2'} href={'/authors/' + user.id}>
                View Public Profile
              </Link>
            )}
          </form>
        </section>
        <section className={panel + ' space-y-3'}>
          <div className="flex justify-between items-center">
            <h2 className="flex items-center gap-2 font-bold">
              <Bell size={17} /> Notifications
            </h2>
            <form action={markNotifications}>
              <button className={button}>Mark All Read</button>
            </form>
          </div>
          {(notes.data ?? []).map((n) => (
            <div
              key={n.id}
              className={
                'border-b border-navy-700 p-2 text-sm ' +
                (!n.read_at ? 'font-semibold text-blue-400' : 'text-ink-400')
              }
            >
              {n.message}
              <p className="text-xs text-ink-400">
                {new Date(n.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </p>
            </div>
          ))}
          {!notes.data?.length && <p className="text-sm text-ink-400">No notifications.</p>}
        </section>
      </div>
      <section className={panel + ' space-y-2'}>
        <h2 className="font-bold">Revision History</h2>
        {(activity.data ?? []).map((a) => (
          <details key={a.id} className="rounded border border-navy-700 p-2">
            <summary className="text-sm capitalize">
              {a.action.replaceAll('_', ' ')} ·{' '}
              {new Date(a.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </summary>
            <p className="text-sm text-ink-400">{a.feedback}</p>
            {a.snapshot && (
              <div className="mt-2 text-sm">
                <b>{a.snapshot.title}</b>
                <p className="max-h-48 overflow-auto whitespace-pre-wrap">
                  {a.snapshot.body_markdown}
                </p>
              </div>
            )}
          </details>
        ))}
      </section>
    </div>
  )
}
export default function Page() {
  return (
    <main className="mx-auto max-w-6xl p-5">
      <Suspense fallback="Loading contributor workspace…">
        <Studio />
      </Suspense>
    </main>
  )
}
