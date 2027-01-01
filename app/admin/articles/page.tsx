// Protected article list: category tabs, filters, sort dropdown, sortable columns and pagination.
import { Suspense } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireAdmin } from '@/features/admin/auth'
import { deleteArticle, setArticleStatus } from '@/features/admin/actions'
import { ADMIN_PAGE_SIZE, first, type RawParams } from '@/features/admin/list-params'
import {
  articleListHref,
  getAdminArticles,
  getArticleCategoryTabs,
  parseArticleFilters,
  sortHref,
} from '@/features/admin/article-list'
import { FORMAT_OPTIONS } from '@/features/articles/filters'
import CategoryTabs, { type Tab } from '@/components/admin/category-tabs'
import AdminPagination from '@/components/admin/admin-pagination'
import ArticleFilterForm from '@/components/admin/article-filter-form'
import ConfirmButton from '@/components/admin/confirm-button'
import SortHeader from '@/components/admin/sort-header'
import { formatDate } from '@/lib/format-date'

export const metadata = { title: 'Articles | Admin', robots: { index: false, follow: false } }

const NOTICES: Record<string, string | undefined> = {
  saved: 'Article saved.',
  deleted: 'Article deleted.',
}

const rowButton =
  'rounded-md border border-navy-700 px-2.5 py-1 text-xs transition hover:bg-navy-800'

async function Content({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams
  const filters = parseArticleFilters(raw)
  const { supabase } = await requireAdmin()

  const [{ rows, total }, tabs] = await Promise.all([
    getAdminArticles(supabase, filters),
    getArticleCategoryTabs(supabase, filters),
  ])

  const tabItems: Tab[] = [
    {
      label: 'All',
      count: tabs.total,
      href: articleListHref(filters, { category: '', page: 1 }),
      active: filters.category === '',
    },
    ...tabs.categories.map((category) => ({
      label: category.name,
      count: category.count,
      href: articleListHref(filters, { category: String(category.id), page: 1 }),
      active: filters.category === String(category.id),
    })),
    {
      label: 'Uncategorised',
      count: tabs.uncategorised,
      href: articleListHref(filters, { category: 'none', page: 1 }),
      active: filters.category === 'none',
    },
  ]

  const notice = NOTICES[first(raw.notice)]

  return (
    <div className="space-y-5">
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-green-500/40 bg-green-500/10 px-4 py-2 text-sm text-green-400"
        >
          {notice}
        </p>
      )}

      <CategoryTabs tabs={tabItems} label="Article Categories" />
      <ArticleFilterForm filters={filters} categories={tabs.categories} />

      <p className="text-sm text-ink-400" aria-live="polite">
        {total} {total === 1 ? 'article' : 'articles'} found
      </p>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-navy-700 bg-navy-900 p-10 text-center text-ink-400">
          No articles match these filters.{' '}
          <Link href="/admin/articles" className="text-blue-400 hover:text-blue-300">
            Reset filters
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-navy-700 bg-navy-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-navy-700 text-ink-400">
              <tr>
                <SortHeader
                  label="Title"
                  href={sortHref(filters, 'title')}
                  active={filters.sort === 'title'}
                  direction={filters.dir}
                />
                <SortHeader
                  label="Category"
                  href={sortHref(filters, 'category')}
                  active={filters.sort === 'category'}
                  direction={filters.dir}
                />
                <SortHeader
                  label="Format"
                  href={sortHref(filters, 'format')}
                  active={filters.sort === 'format'}
                  direction={filters.dir}
                />
                <SortHeader
                  label="Status"
                  href={sortHref(filters, 'status')}
                  active={filters.sort === 'status'}
                  direction={filters.dir}
                />
                <SortHeader
                  label="Published"
                  href={sortHref(filters, 'published')}
                  active={filters.sort === 'published'}
                  direction={filters.dir}
                />
                <SortHeader
                  label="Updated"
                  href={sortHref(filters, 'updated')}
                  active={filters.sort === 'updated'}
                  direction={filters.dir}
                />
                <th scope="col" className="p-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-navy-700 last:border-0">
                  <td className="p-3">
                    <Link
                      href={`/admin/articles/${row.id}/edit`}
                      className="font-semibold hover:text-orange-400"
                    >
                      {row.title}
                    </Link>
                    <p className="text-xs text-ink-400">/{row.slug}</p>
                  </td>
                  <td className="p-3 text-ink-400">
                    {row.article_categories?.name ?? 'Uncategorised'}
                  </td>
                  <td className="p-3 text-ink-400">
                    {FORMAT_OPTIONS.find((option) => option.value === row.format)?.label ?? '—'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.status === 'published'
                          ? 'bg-green-500/15 text-green-400'
                          : 'bg-orange-500/15 text-orange-400'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="p-3 text-ink-400">
                    {row.published_at ? formatDate(row.published_at) : '—'}
                  </td>
                  <td className="p-3 text-ink-400">{formatDate(row.updated_at)}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Link href={`/admin/articles/${row.id}/edit`} className={rowButton}>
                        Edit
                      </Link>
                      <form action={setArticleStatus}>
                        <input type="hidden" name="id" value={row.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={row.status === 'published' ? 'draft' : 'published'}
                        />
                        <button type="submit" className={rowButton}>
                          {row.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                      </form>
                      <form action={deleteArticle}>
                        <input type="hidden" name="id" value={row.id} />
                        <ConfirmButton
                          message={`Delete "${row.title}" permanently? This cannot be undone.`}
                          className={`${rowButton} text-red-400`}
                        >
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminPagination
        page={filters.page}
        total={total}
        pageSize={ADMIN_PAGE_SIZE}
        hrefFor={(page) => articleListHref(filters, { page })}
      />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin" className="text-sm text-blue-400 hover:text-blue-300">
        ← Dashboard
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Articles</h1>
        <Link href="/admin/articles/calendar" className="rounded border border-navy-700 px-4 py-2 text-sm hover:border-blue-500">Editorial calendar</Link>
        <Link
          href="/admin/articles/new"
          className="flex items-center gap-1.5 rounded-md bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-400"
        >
          <Plus size={16} aria-hidden="true" /> New Article
        </Link>
      </div>
      <Suspense fallback={<p className="text-ink-400">Loading articles…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
