import Link from 'next/link'
import { FORMAT_OPTIONS, type ArchiveFilters } from '@/features/articles/filters'

type Props = {
  filters: ArchiveFilters
  categories: { name: string; slug: string }[]
  authors: { user_id: string; name: string }[]
}

const fieldClass =
  'w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 text-sm outline-none focus:border-blue-500'

// A plain HTML form: submitting it reloads the page with the filters in the URL.
export default function ArticleFilters({ filters, categories, authors }: Props) {
  return (
    <form
      method="get"
      action="/articles"
      className="grid gap-4 rounded-xl border border-navy-700 bg-navy-900 p-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      <div className="sm:col-span-2 lg:col-span-2">
        <label htmlFor="q" className="mb-1 block text-sm text-ink-400">
          Search
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.query}
          maxLength={100}
          placeholder="Title or keyword"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="category" className="mb-1 block text-sm text-ink-400">
          Category
        </label>
        <select
          id="category"
          name="category"
          defaultValue={filters.category ?? ''}
          className={fieldClass}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="format" className="mb-1 block text-sm text-ink-400">
          Format
        </label>
        <select
          id="format"
          name="format"
          defaultValue={filters.format ?? ''}
          className={fieldClass}
        >
          <option value="">All formats</option>
          {FORMAT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="sort" className="mb-1 block text-sm text-ink-400">
          Sort
        </label>
        <select id="sort" name="sort" defaultValue={filters.sort} className={fieldClass}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="views">Most viewed</option>
        </select>
      </div>

      <label className="block text-sm text-ink-400">
        Author
        <select name="author" defaultValue={filters.author ?? ''} className={fieldClass}>
          <option value="">All authors</option>
          {authors.map((a) => (
            <option key={a.user_id} value={a.user_id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm text-ink-400">
        Published from
        <input type="date" name="from" defaultValue={filters.from ?? ''} className={fieldClass} />
      </label>
      <label className="block text-sm text-ink-400">
        Published to
        <input type="date" name="to" defaultValue={filters.to ?? ''} className={fieldClass} />
      </label>
      <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-5">
        <button
          type="submit"
          className="rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-400"
        >
          Apply filters
        </button>
        <Link href="/articles" className="text-sm text-blue-400 hover:text-blue-300">
          Reset
        </Link>
      </div>
    </form>
  )
}
