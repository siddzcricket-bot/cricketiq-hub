// Protected Quiz Admin list, using the same controls and layout as Articles.
import { Suspense } from 'react'
import Link from 'next/link'
import { Plus, Upload } from 'lucide-react'
import { requireAdmin } from '@/features/admin/auth'
import { ADMIN_PAGE_SIZE, first, type RawParams } from '@/features/admin/list-params'
import { getAdminQuizQuestions, getQuizAdminTotals, getQuizCategoryTabs } from '@/features/admin/quiz-list'
import { parseQuizFilters, quizListHref } from '@/features/admin/quiz-list-params'
import CategoryTabs, { type Tab } from '@/components/admin/category-tabs'
import AdminPagination from '@/components/admin/admin-pagination'
import QuizFilterForm from '@/components/admin/quiz-filter-form'
import QuizQuestionTable from '@/components/admin/quiz-question-table'

export const metadata = { title: 'Quiz questions | Admin', robots: { index: false, follow: false } }

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams
  const filters = parseQuizFilters(raw)
  const { supabase } = await requireAdmin()
  const [{ rows, total }, tabs, totals] = await Promise.all([
    getAdminQuizQuestions(supabase, filters),
    getQuizCategoryTabs(supabase, filters),
    getQuizAdminTotals(supabase),
  ])

  const tabItems: Tab[] = [
    { label: 'All', count: tabs.total, href: quizListHref(filters, { category: '', page: 1 }), active: !filters.category },
    ...tabs.categories.map((category) => ({
      label: category.name,
      count: category.count,
      href: quizListHref(filters, { category: String(category.id), page: 1 }),
      active: filters.category === String(category.id),
    })),
    { label: 'Uncategorised', count: tabs.uncategorised, href: quizListHref(filters, { category: 'none', page: 1 }), active: filters.category === 'none' },
  ]

  const notices = first(raw.notice)
  const changed = /^\d+$/.test(first(raw.changed)) ? Number(first(raw.changed)) : 0
  const notice = notices === 'saved'
    ? 'Question saved.'
    : notices === 'published' || notices === 'unpublished'
      ? `${changed} ${changed === 1 ? 'question' : 'questions'} ${notices}.`
      : null

  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-400">{notice}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        {([
          { label: 'Total questions', count: totals.all, status: 'all', color: 'text-blue-400' },
          { label: 'Published', count: totals.published, status: 'published', color: 'text-green-400' },
          { label: 'Draft / unpublished', count: totals.drafts, status: 'draft', color: 'text-orange-400' },
        ] as const).map((card) => (
          <Link key={card.status} href={quizListHref(parseQuizFilters({}), { status: card.status })}
            className="rounded-xl border border-navy-700 bg-navy-900 p-5 transition hover:border-blue-500/60">
            <p className="text-sm text-ink-400">{card.label}</p>
            <p className={`mt-2 text-3xl font-bold ${card.color}`}>{card.count.toLocaleString('en-IN')}</p>
          </Link>
        ))}
      </div>

      <CategoryTabs tabs={tabItems} label="Quiz categories" />
      <QuizFilterForm filters={filters} categories={tabs.categories} />
      <p className="text-sm text-ink-400" aria-live="polite">{total.toLocaleString('en-IN')} {total === 1 ? 'question' : 'questions'} found</p>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-navy-700 bg-navy-900 p-10 text-center text-ink-400">
          No questions match this page and filters.{' '}
          <Link href="/admin/quiz" className="text-blue-400 hover:text-blue-300">Reset filters</Link>
        </div>
      ) : (
        // Clear the client selection whenever the filters, page or row results change.
        <QuizQuestionTable key={JSON.stringify([filters, rows.map((row) => [row.id, row.is_published]), notices, changed])}
          rows={rows} total={total} filters={filters} />
      )}

      <AdminPagination page={filters.page} total={total} pageSize={ADMIN_PAGE_SIZE}
        hrefFor={(page) => quizListHref(filters, { page })} />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <Link href="/admin" className="text-sm text-blue-400 hover:text-blue-300">← Dashboard</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Quiz questions</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/quiz/import" className="flex items-center gap-1.5 rounded-md border border-blue-500 px-4 py-2 text-sm font-semibold text-blue-400 transition hover:bg-blue-500/10">
            <Upload size={16} aria-hidden="true" /> Bulk import CSV
          </Link>
          <Link href="/admin/quiz/new" className="flex items-center gap-1.5 rounded-md bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-400">
            <Plus size={16} aria-hidden="true" /> New question
          </Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-ink-400">Loading quiz questions…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
