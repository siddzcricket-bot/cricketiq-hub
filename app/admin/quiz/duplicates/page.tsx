import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { cleanSearch, first, type RawParams } from '@/features/admin/list-params'
import { istDate, istTime } from '@/features/admin/quiz-dates'
import {
  DUPLICATE_SCAN_LIMIT,
  DUPLICATE_RESULT_LIMIT,
  findQuizDuplicates,
  type DuplicateQuestion,
} from '@/features/admin/quiz-duplicates'
import QuizManagementNav from '@/components/admin/quiz-management-nav'
import { QuizDuplicateDelete } from '@/components/admin/quiz-management-controls'

export const metadata = {
  title: 'Quiz duplicate review | Admin',
  robots: { index: false, follow: false },
}

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { supabase } = await requireAdmin()
  const raw = await searchParams
  const q = cleanSearch(first(raw.q))
  const scan = first(raw.scan) === '1'
  const form = (
    <form
      action="/admin/quiz/duplicates"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-navy-700 bg-navy-900 p-4"
    >
      <input type="hidden" name="scan" value="1" />
      <label className="grow text-sm text-ink-400">
        Optional Question Search
        <input
          name="q"
          defaultValue={q}
          placeholder="e.g. World Cup"
          className="mt-1 block w-full rounded-lg border border-navy-700 bg-navy-950 p-2 text-ink-100"
        />
      </label>
      <button className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white">
        Scan for Duplicates
      </button>
      <Link href="/admin/quiz/duplicates" className="px-2 py-2 text-sm text-blue-400">
        Reset
      </Link>
    </form>
  )
  if (!scan)
    return (
      <>
        <p className="text-sm text-ink-400">
          Find exact, punctuation/spacing variants and likely reworded questions. Review the
          candidates manually before moving any question to Trash.
        </p>
        {form}
      </>
    )
  const rows: DuplicateQuestion[] = []
  let total = 0
  for (let offset = 0; offset < DUPLICATE_SCAN_LIMIT; offset += 500) {
    let query = supabase
      .from('quiz_questions')
      .select('id,question_text,is_published,created_at,category_id,era,format,difficulty', {
        count: offset === 0 ? 'exact' : undefined,
      })
      .is('deleted_at', null)
    if (q) query = query.ilike('question_text', '%' + q + '%')
    const { data, count, error } = await query.order('id').range(offset, offset + 499)
    if (error)
      return (
        <>
          {form}
          <p role="alert" className="text-status-error">
            {error.message}
          </p>
        </>
      )
    if (offset === 0) total = count ?? 0
    rows.push(...((data ?? []) as DuplicateQuestion[]))
    if (!data || data.length < 500) break
  }
  const { pairs, truncated } = findQuizDuplicates(rows)
  return (
    <>
      {form}
      <div className="rounded-xl border border-navy-700 bg-navy-900 p-4">
        <p className="font-semibold">
          {pairs.length.toLocaleString('en-IN')} suggested pairs ·{' '}
          {rows.length.toLocaleString('en-IN')} active questions scanned
        </p>
        <p className="mt-1 text-sm text-ink-400">
          Exact and normalised matches are prioritised. Similarity is based on shared words, not
          factual equivalence; correct questions may be flagged and duplicates may be missed.
          Nothing is deleted automatically.
        </p>
        {(total > rows.length || truncated) && (
          <p className="mt-2 text-sm text-status-warning">
            Showing up to {DUPLICATE_RESULT_LIMIT} pairs from at most{' '}
            {DUPLICATE_SCAN_LIMIT.toLocaleString('en-IN')} questions. Narrow the search for more
            targeted results.
          </p>
        )}
      </div>
      {!pairs.length && (
        <div className="rounded-xl border border-navy-700 p-8 text-center text-ink-400">
          No duplicate candidates found in this scan.
        </div>
      )}
      {pairs.map(({ first, second, type, similarity }) => (
        <section
          key={first.id + '-' + second.id}
          className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                'rounded-full px-3 py-1 text-xs font-semibold ' +
                (type === 'Similar'
                  ? 'bg-orange-500/10 text-status-warning'
                  : 'bg-red-500/10 text-status-error')
              }
            >
              {type}
            </span>
            {type === 'Similar' && (
              <span className="text-xs text-ink-400">
                {Math.round(similarity * 100)}% token overlap
              </span>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {[first, second].map((row) => (
              <div
                key={row.id}
                className="space-y-3 rounded-lg border border-navy-700 bg-navy-950 p-4"
              >
                <div className="flex justify-between gap-2 text-xs text-ink-400">
                  <span>
                    #{row.id} · {istDate(row.created_at)} {istTime(row.created_at)}
                  </span>
                  <span
                    className={row.is_published ? 'text-status-success' : 'text-status-warning'}
                  >
                    {row.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <p className="font-semibold">{row.question_text}</p>
                <p className="text-xs text-ink-400">
                  {[
                    row.era,
                    row.format,
                    row.difficulty,
                    row.category_id && 'Category #' + row.category_id,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <div className="flex flex-wrap items-start gap-3">
                  <Link
                    href={'/admin/quiz/' + row.id + '/edit'}
                    className="rounded-lg border border-blue-500/50 px-3 py-2 text-xs font-semibold text-blue-400"
                  >
                    Review Question and Answers
                  </Link>
                  <QuizDuplicateDelete id={row.id} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8">
      <Link href="/admin/quiz" className="text-sm text-blue-400">
        ← Question bank
      </Link>
      <h1 className="text-2xl font-extrabold">Duplicate Review</h1>
      <QuizManagementNav active="duplicates" />
      <Suspense fallback={<p>Scanning questions…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
