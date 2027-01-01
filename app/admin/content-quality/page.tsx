import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { dateCoverage, type CmsSummary } from '@/features/content-admin/model'
import { Metric, panel } from '@/components/auction/ui'
async function Content() {
  const { supabase } = await requireAdmin()
  const [guess, history, quiz, drafts, guessFailed, historyFailed] = await Promise.all([
    supabase.rpc('admin_cms_summary', { k: 'guess' }),
    supabase.rpc('admin_cms_summary', { k: 'history' }),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null)
      .eq('is_published', false),
    supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    supabase
      .from('cms_import_rows')
      .select('csv_line,cms_import_batches!inner(kind)', { count: 'exact', head: true })
      .eq('cms_import_batches.kind', 'guess')
      .in('outcome', ['duplicate', 'invalid', 'failed']),
    supabase
      .from('cms_import_rows')
      .select('csv_line,cms_import_batches!inner(kind)', { count: 'exact', head: true })
      .eq('cms_import_batches.kind', 'history')
      .in('outcome', ['duplicate', 'invalid', 'failed']),
  ])
  const g = guess.data as CmsSummary | null,
    h = history.data as CmsSummary | null
  const cards = [
    ['Quiz drafts', quiz.count ?? 'Unavailable', '/admin/quiz?status=draft'],
    ['Article drafts', drafts.count ?? 'Unavailable', '/admin/articles?status=draft'],
    ['Guess players needing hints', g?.fewHints ?? 'Unavailable', '/admin/guess?quality=few_hints'],
    [
      'Guess hints without source',
      g?.missingSource ?? 'Unavailable',
      '/admin/guess?quality=missing_source',
    ],
    [
      'Missing history calendar days',
      h ? dateCoverage(h.calendar ?? {}).filter((d) => !d.count).length : 'Unavailable',
      '/admin/history/quality',
    ],
    [
      'History events without source',
      h?.missingSource ?? 'Unavailable',
      '/admin/history?quality=missing_source',
    ],
    [
      'History events without description',
      h?.missingDescription ?? 'Unavailable',
      '/admin/history?quality=missing_description',
    ],
    ['Guess import issue receipts', guessFailed.count ?? 'Unavailable', '/admin/guess/imports'],
    [
      'History import issue receipts',
      historyFailed.count ?? 'Unavailable',
      '/admin/history/imports',
    ],
  ] as const
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([l, v, href]) => (
          <Link key={l} href={href} className="hover:ring-1 hover:ring-blue-500 rounded-xl">
            <Metric label={l} value={v} />
          </Link>
        ))}
      </div>
      <div className={panel + ' grid sm:grid-cols-2 gap-3'}>
        {[
          ['Quiz duplicate review', '/admin/quiz/duplicates'],
          ['Guess duplicate review', '/admin/guess/duplicates'],
          ['History duplicate review', '/admin/history/duplicates'],
          ['Quiz import history', '/admin/quiz/history'],
          ['Guess import history', '/admin/guess/imports'],
          ['History import history', '/admin/history/imports'],
        ].map(([l, href]) => (
          <Link key={href} className="auction-button justify-start" href={href}>
            {l}
          </Link>
        ))}
      </div>
    </>
  )
}
export default function Page() {
  return (
    <main className="mx-auto max-w-6xl p-5 space-y-4">
      <Link href="/admin" className="text-blue-400 cricket-inline-action">
        ← Admin dashboard
      </Link>
      <h1 className="text-3xl font-black">Content Quality</h1>
      <p className="text-ink-400">Find gaps, drafts and import issues without modifying content.</p>
      <Suspense fallback={<p>Checking content quality…</p>}>
        <Content />
      </Suspense>
    </main>
  )
}
