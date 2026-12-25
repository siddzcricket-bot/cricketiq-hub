import { Suspense } from 'react'
import { requireAdmin } from '@/features/admin/auth'

export const metadata = { title: 'Admin Dashboard', robots: { index: false, follow: false } }

async function Dashboard() {
  const { supabase } = await requireAdmin()
  const results = await Promise.all([
    supabase.from('articles').select('id', { count: 'exact', head: true }),
    supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    supabase.from('quiz_questions').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('quiz_questions').select('id', { count: 'exact', head: true }).eq('is_published', true),
    supabase.from('quiz_questions').select('id', { count: 'exact', head: true }).eq('is_published', false).is('deleted_at', null),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }),
    supabase.from('contributor_access').select('user_id',{count:'exact',head:true}).eq('status','pending'),
    supabase.from('article_submissions').select('id',{count:'exact',head:true}).in('status',['submitted','in_review']),
    supabase.from('cricket_history_events').select('id',{count:'exact',head:true}),
    supabase.from('tags').select('id',{count:'exact',head:true}),
  ])
  const labels = ['Total articles', 'Published articles', 'Total quiz questions', 'Published quiz questions', 'Draft quiz questions', 'Registered profiles', 'Quiz attempts','Pending contributor requests','Articles awaiting review','History events','Tags']
  return <div className="space-y-6">
    <header><p className="text-sm font-semibold text-orange-500">ADMIN WORKSPACE</p><h1 className="mt-2 text-3xl font-extrabold">Dashboard</h1><p className="mt-2 text-ink-400">Manage CricketIQ content and monitor activity.</p></header>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {results.map((result, i) => <section key={labels[i]} className="rounded-xl border border-navy-700 bg-navy-900 p-5"><h2 className="text-sm text-ink-400">{labels[i]}</h2><p className="mt-2 text-3xl font-bold text-blue-400">{result.error ? 'Unavailable' : result.count ?? 'Unavailable'}</p></section>)}
    </div>
    <section className="rounded-xl border border-navy-700 bg-navy-900 p-5"><h2 className="text-xl font-bold">Content management</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{[["Articles","articles"],["Quiz questions","quiz"],["Categories","categories"],["Tags","tags"],["Users and roles","users"],["Contributor moderation","contributors"],["Article analytics","analytics"],["On This Day","history"]].map(([label,route])=><a key={route} href={"/admin/"+route} className="rounded-lg border border-navy-700 p-4 font-semibold text-blue-400 hover:bg-navy-800">{label} →</a>)}</div></section>
  </div>
}

export default function AdminPage() {
  return <main className="mx-auto max-w-6xl px-4 py-10"><Suspense fallback={<p className="text-ink-400">Checking admin access…</p>}><Dashboard /></Suspense></main>
}

