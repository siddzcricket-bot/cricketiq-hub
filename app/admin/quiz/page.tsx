// Protected question bank and Trash share the same filters and bulk controls.
import { Suspense } from 'react'
import Link from 'next/link'
import { Download, Plus, Upload } from 'lucide-react'
import { requireAdmin } from '@/features/admin/auth'
import { ADMIN_PAGE_SIZE, first, type RawParams } from '@/features/admin/list-params'
import {
  getAdminQuizQuestions,
  getQuizAdminTotals,
  getQuizCategoryTabs,
  getQuizCategories,
} from '@/features/admin/quiz-list'
import {
  parseQuizFilters,
  quizFilterFields,
  quizListHref,
  validId,
} from '@/features/admin/quiz-list-params'
import { quizDateRange } from '@/features/admin/quiz-dates'
import CategoryTabs, { type Tab } from '@/components/admin/category-tabs'
import AdminPagination from '@/components/admin/admin-pagination'
import QuizFilterForm from '@/components/admin/quiz-filter-form'
import QuizQuestionTable from '@/components/admin/quiz-question-table'
import QuizManagementNav from '@/components/admin/quiz-management-nav'

export const metadata = { title: 'Quiz questions | Admin', robots: { index: false, follow: false } }

const actionLabels: Record<string, string> = {
  publish: 'published',
  unpublish: 'unpublished',
  trash: 'moved to Trash',
  restore: 'restored as drafts',
  purge: 'permanently deleted',
  edit: 'updated',
}

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams
  const filters = parseQuizFilters(raw)
  const { supabase } = await requireAdmin()
  const invalidDates =
    quizDateRange(filters).error ||
    (first(raw.batch) && first(raw.batch) !== 'none' && !validId(first(raw.batch))
      ? 'Enter a valid import batch ID.'
      : undefined)
  const now = new Date().toISOString()
  const trash = filters.view === 'trash'
  const nav = <QuizManagementNav active={trash ? 'trash' : 'bank'} />
  if (invalidDates)
    return (
      <>
        {nav}
        <p
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-status-error"
        >
          {invalidDates} No questions have been selected.
        </p>
        <QuizFilterForm
          filters={filters}
          categories={await getQuizCategories(supabase)}
          now={now}
        />
      </>
    )

  const [{ rows, total }, tabs, totals] = await Promise.all([
    getAdminQuizQuestions(supabase, filters),
    getQuizCategoryTabs(supabase, filters),
    getQuizAdminTotals(supabase),
  ])
  const tabItems: Tab[] = [
    {
      label: 'All',
      count: tabs.total,
      href: quizListHref(filters, { category: '', page: 1 }),
      active: !filters.category,
    },
    ...tabs.categories.map((category) => ({
      label: category.name,
      count: category.count,
      href: quizListHref(filters, { category: String(category.id), page: 1 }),
      active: filters.category === String(category.id),
    })),
    {
      label: 'Uncategorised',
      count: tabs.uncategorised,
      href: quizListHref(filters, { category: 'none', page: 1 }),
      active: filters.category === 'none',
    },
  ]

  const notices = first(raw.notice)
  const changed = /^\d+$/.test(first(raw.changed)) ? Number(first(raw.changed)) : 0
  const blocked = /^\d+$/.test(first(raw.blocked)) ? Number(first(raw.blocked)) : 0
  const label = actionLabels[notices]
  const notice =
    notices === 'saved'
      ? 'Question saved.'
      : label
        ? `${changed.toLocaleString('en-IN')} ${changed === 1 ? 'question' : 'questions'} ${label}.`
        : null
  const exportParams = new URLSearchParams({ ...quizFilterFields(filters), scope: 'matching' })

  return (
    <div className="space-y-5">
      {nav}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-status-success"
        >
          {notice}
        </p>
      )}
      {blocked > 0 && (
        <p
          role="alert"
          className="rounded-lg border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-sm text-status-warning"
        >
          {blocked} questions with saved quiz answers were protected and remain in Trash.
        </p>
      )}
      {trash && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
          <h2 className="font-bold text-status-error">Trash</h2>
          <p className="mt-1 text-sm text-ink-400">
            Restore questions as drafts, or permanently delete only questions without saved answers.
            Trashed questions are hidden from the public bank.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            {
              label: 'Active questions',
              count: totals.all,
              status: 'all',
              view: 'bank',
              color: 'text-blue-400',
            },
            {
              label: 'Published',
              count: totals.published,
              status: 'published',
              view: 'bank',
              color: 'text-status-success',
            },
            {
              label: 'Draft / unpublished',
              count: totals.drafts,
              status: 'draft',
              view: 'bank',
              color: 'text-status-warning',
            },
            {
              label: 'In Trash',
              count: totals.trash,
              status: 'all',
              view: 'trash',
              color: 'text-status-error',
            },
          ] as const
        ).map((card) => (
          <Link
            key={card.label}
            href={quizListHref(parseQuizFilters({}), { status: card.status, view: card.view })}
            className="rounded-xl border border-navy-700 bg-navy-900 p-4 transition hover:border-blue-500/60"
          >
            <p className="text-sm text-ink-400">{card.label}</p>
            <p className={`mt-2 text-3xl font-bold ${card.color}`}>
              {card.count.toLocaleString('en-IN')}
            </p>
          </Link>
        ))}
      </div>
      <CategoryTabs tabs={tabItems} label="Quiz categories" />
      <QuizFilterForm filters={filters} categories={tabs.categories} now={now} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-400" aria-live="polite">
          {total.toLocaleString('en-IN')} {total === 1 ? 'question' : 'questions'} found · Added
          times shown in IST
        </p>
        {total > 0 && (
          <a
            href={'/admin/quiz/export?' + exportParams.toString()}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-500/50 px-4 py-2 text-sm font-semibold text-blue-400 hover:bg-blue-500/10"
          >
            <Download size={16} /> Export all matching CSV
          </a>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-navy-700 bg-navy-900 p-10 text-center text-ink-400">
          No questions match this page and filters.{' '}
          <Link
            href={trash ? '/admin/quiz?view=trash' : '/admin/quiz'}
            className="text-blue-400 cricket-inline-action"
          >
            Reset filters
          </Link>
        </div>
      ) : (
        <QuizQuestionTable
          key={JSON.stringify([
            filters,
            rows.map((row) => [row.id, row.is_published, row.updated_at]),
            notices,
            changed,
          ])}
          rows={rows}
          total={total}
          filters={filters}
          categories={tabs.categories}
        />
      )}
      <AdminPagination
        page={filters.page}
        total={total}
        pageSize={ADMIN_PAGE_SIZE}
        hrefFor={(page) => quizListHref(filters, { page })}
      />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8">
      <Link href="/admin" className="text-sm text-blue-400 hover:text-blue-300">
        ← Dashboard
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Quiz question bank</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/quiz/import"
            className="flex items-center gap-1.5 rounded-md border border-blue-500 px-4 py-2 text-sm font-semibold text-blue-400 hover:bg-blue-500/10"
          >
            <Upload size={16} /> Bulk import CSV
          </Link>
          <Link
            href="/admin/quiz/new"
            className="flex items-center gap-1.5 rounded-md bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            <Plus size={16} /> New question
          </Link>
        </div>
      </div>
      <Suspense fallback={<p className="text-ink-400">Loading quiz questions…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
