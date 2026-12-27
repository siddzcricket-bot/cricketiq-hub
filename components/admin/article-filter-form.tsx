import Link from 'next/link'
import { FORMAT_OPTIONS } from '@/features/articles/filters'
import { COLUMN_LABELS, SORT_PRESETS, type ArticleListFilters } from '@/features/admin/article-list'

const field =
  'w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 text-sm outline-none focus:border-blue-500'

export default function ArticleFilterForm({
  filters,
  categories,
}: {
  filters: ArticleListFilters
  categories: { id: number; name: string }[]
}) {
  const currentSort = `${filters.sort}_${filters.dir}`
  const isPreset = SORT_PRESETS.some((preset) => preset.value === currentSort)

  return (
    <form
      method="get"
      action="/admin/articles"
      className="grid gap-3 rounded-xl border border-navy-700 bg-navy-900 p-4 sm:grid-cols-2 lg:grid-cols-6"
    >
      <div className="sm:col-span-2">
        <label htmlFor="q" className="mb-1 block text-xs text-ink-400">
          Search title or slug
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          maxLength={100}
          className={field}
        />
      </div>

      <div>
        <label htmlFor="status" className="mb-1 block text-xs text-ink-400">
          Status
        </label>
        <select id="status" name="status" defaultValue={filters.status} className={field}>
          <option value="all">All</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
      </div>

      <div>
        <label htmlFor="category" className="mb-1 block text-xs text-ink-400">
          Category
        </label>
        <select id="category" name="category" defaultValue={filters.category} className={field}>
          <option value="">All</option>
          <option value="none">Uncategorised</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="format" className="mb-1 block text-xs text-ink-400">
          Format
        </label>
        <select id="format" name="format" defaultValue={filters.format} className={field}>
          <option value="">All</option>
          {FORMAT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="sort" className="mb-1 block text-xs text-ink-400">
          Sort by
        </label>
        <select id="sort" name="sort" defaultValue={currentSort} className={field}>
          {!isPreset && (
            <option value={currentSort}>
              {COLUMN_LABELS[filters.sort]} {filters.dir === 'asc' ? '↑ ascending' : '↓ descending'}{' '}
              (from column)
            </option>
          )}
          {SORT_PRESETS.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-6">
        <button
          type="submit"
          className="rounded-md bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-400"
        >
          Apply filters
        </button>
        <Link href="/admin/articles" className="text-sm text-blue-400 hover:text-blue-300">
          Reset
        </Link>
      </div>
    </form>
  )
}
