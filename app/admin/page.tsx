import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { AnimatedNumber } from '@/components/navigation/animated-number'
import { Bell, PenLine, Upload, BarChart3, Users } from 'lucide-react'
import { Metric, panel } from '@/components/auction/ui'

export const metadata = { title: 'Admin Dashboard', robots: { index: false, follow: false } }

const groups = [
  [
    'Content management',
    [
      ['Articles', 'articles'],
      ['Quiz questions', 'quiz'],
      ['Guess the Player', 'guess'],
      ['On This Day', 'history'],
      ['Daily Cricket Challenge', 'daily'],
      ['Categories', 'categories'],
      ['Tags', 'tags'],
      ['Content quality', 'content-quality'],
      ['SEO & search visibility', 'seo'],
    ],
  ],
  [
    'Users & moderation',
    [
      ['Users and roles', 'users'],
      ['Contributor moderation', 'contributors'],
      ['Mobile support', 'mobile-support'],
    ],
  ],
  [
    'Reports & imports',
    [
      ['Article analytics', 'analytics'],
      ['Quiz & game analytics', 'game-analytics'],
      ['Quiz import history', 'quiz/history'],
      ['Guess import history', 'guess/imports'],
      ['History import history', 'history/imports'],
    ],
  ],
] as const

async function Dashboard() {
  const { supabase } = await requireAdmin()
  const results = await Promise.all([
    supabase
      .from('articles')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published'),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', false)
      .is('deleted_at', null),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }),
    supabase
      .from('contributor_access')
      .select('user_id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('article_submissions')
      .select('id', { count: 'exact', head: true })
      .in('status', ['submitted', 'in_review']),
    supabase.from('tags').select('id', { count: 'exact', head: true }),
    supabase.rpc('admin_cms_summary', { k: 'guess' }),
    supabase.rpc('admin_cms_summary', { k: 'history' }),
    supabase.from('articles').select('id', { count: 'exact', head: true }),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', true)
      .is('deleted_at', null),
  ])
  const values = results
    .slice(0, 8)
    .map((r) => (r.error ? 'Unavailable' : (r.count ?? 'Unavailable')))
  const guess = results[8].data,
    history = results[9].data
  const cards: [string, string | number, string][] = [
    ['Total articles', results[10].count ?? 'Unavailable', 'articles'],
    ['Published quiz questions', results[11].count ?? 'Unavailable', 'quiz?status=published'],
    ['Published articles', values[0], 'articles?status=published'],
    ['Quiz questions', values[1], 'quiz'],
    ['Quiz drafts', values[2], 'quiz?status=draft'],
    ['Guess players', guess?.players ?? 'Unavailable', 'guess'],
    ['Active player hints', guess?.active ?? 'Unavailable', 'guess'],
    ['Published history events', history?.published ?? 'Unavailable', 'history?status=published'],
    ['Registered profiles', values[3], 'users'],
    ['Quiz attempts', values[4], 'game-analytics'],
    ['Pending contributor requests', values[5], 'contributors'],
    ['Articles awaiting review', values[6], 'contributors'],
    ['Tags', values[7], 'tags'],
  ]
  return (
    <div className="space-y-6">
      <header className="utility-hero admin-workspace-hero">
        <h1 className="text-3xl font-extrabold">Admin Dashboard</h1>
        <p className="mt-2 text-ink-400">Manage CricketIQ content, users and activity.</p>
        <div className="admin-quick-actions">
          <Link className="swiss-outline" href="/contributor/editor"><PenLine size={16}/> Write Article</Link>
          <Link className="swiss-outline" href="/admin/quiz/import"><Upload size={16}/> Import Questions</Link>
          <Link className="swiss-outline" href="/admin/analytics"><BarChart3 size={16}/> Analytics</Link>
        </div>
      </header>
      <section className="admin-review-panel" aria-label="Important Approvals">
        <div className="swiss-section-head"><h2 className="flex items-center gap-2"><Bell size={20}/>Pending Approvals</h2></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Link className="swiss-outline admin-review-link" href="/admin/contributors"><Users size={18}/><span>Contributor Requests</span><strong>{values[5]}</strong></Link>
          <Link className="swiss-outline admin-review-link" href="/admin/contributors"><PenLine size={18}/><span>Articles Awaiting Review</span><strong>{values[6]}</strong></Link>
        </div>
      </section>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, route]) => (
          <Link
            key={label}
            href={'/admin/' + route}
            className="admin-metric-link rounded-xl transition hover:ring-1 hover:ring-blue-500"
          >
            <Metric label={label} value={typeof value === "number" ? <AnimatedNumber value={value} /> : value} />
          </Link>
        ))}
      </div>
      {groups.map(([heading, items]) => (
        <section className={panel} key={heading}>
          <h2 className="text-xl font-bold">{heading}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(([label, route]) => (
              <Link
                key={route}
                href={'/admin/' + route}
                className="rounded-lg border border-navy-700 p-4 font-semibold transition hover:border-blue-500 hover:bg-navy-800 hover:text-blue-400"
              >
                {label} →
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
export default function AdminPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Suspense fallback={<p className="text-ink-400">Checking admin access…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  )
}
