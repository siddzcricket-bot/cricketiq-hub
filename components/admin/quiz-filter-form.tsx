import Link from 'next/link'
import {
  DIFFICULTIES,
  ERAS,
  QUIZ_COLUMN_LABELS,
  QUIZ_FORMATS,
  QUIZ_SORT_PRESETS,
  type QuizListFilters,
} from '@/features/admin/quiz-list-params'
import { istQuickDates } from '@/features/admin/quiz-dates'
import { quizListHref } from '@/features/admin/quiz-list-params'
import type { QuizCategory } from '@/features/admin/quiz-list'

const field =
  'w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 text-sm outline-none focus:border-blue-500'
const label = 'mb-1 block text-xs text-ink-400'

export default function QuizFilterForm({
  filters,
  categories,
  now,
}: {
  filters: QuizListFilters
  categories: QuizCategory[]
  now?: string
}) {
  const currentSort = `${filters.sort}_${filters.dir}`
  const isPreset = QUIZ_SORT_PRESETS.some((preset) => preset.value === currentSort)

  return (
    <form
      method="get"
      action="/admin/quiz"
      className="grid gap-3 rounded-xl border border-navy-700 bg-navy-900 p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <input type="hidden" name="view" value={filters.view} />
      <div className="sm:col-span-2">
        <label htmlFor="q" className={label}>
          Search questions
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          maxLength={100}
          placeholder="Search question text"
          className={field}
        />
      </div>
      <div>
        <label htmlFor="status" className={label}>
          Status
        </label>
        <select id="status" name="status" defaultValue={filters.status} className={field}>
          <option value="all">All</option>
          <option value="draft">Draft / unpublished</option>
          <option value="published">Published</option>
        </select>
      </div>
      <div>
        <label htmlFor="category" className={label}>
          Category
        </label>
        <select id="category" name="category" defaultValue={filters.category} className={field}>
          <option value="">All categories</option>
          <option value="none">Uncategorised</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name} ({category.type}){category.is_active ? '' : ' — inactive'}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="era" className={label}>
          Era
        </label>
        <select id="era" name="era" defaultValue={filters.era} className={field}>
          <option value="">All eras</option>
          {ERAS.map((era) => (
            <option key={era} value={era}>
              {era}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="format" className={label}>
          Format
        </label>
        <select id="format" name="format" defaultValue={filters.format} className={field}>
          <option value="">All formats</option>
          {QUIZ_FORMATS.map((format) => (
            <option key={format.value} value={format.value}>
              {format.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="difficulty" className={label}>
          Difficulty
        </label>
        <select
          id="difficulty"
          name="difficulty"
          defaultValue={filters.difficulty}
          className={field}
        >
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((difficulty) => (
            <option key={difficulty.value} value={difficulty.value}>
              {difficulty.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="sort" className={label}>
          Sort by
        </label>
        <select id="sort" name="sort" defaultValue={currentSort} className={field}>
          {!isPreset && (
            <option value={currentSort}>
              {QUIZ_COLUMN_LABELS[filters.sort]} (
              {filters.dir === 'asc' ? 'ascending' : 'descending'})
            </option>
          )}
          {QUIZ_SORT_PRESETS.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="batch" className={label}>
          Import batch ID
        </label>
        <input
          id="batch"
          name="batch"
          defaultValue={filters.batch}
          className={field}
          placeholder="All, numeric ID or none"
          pattern="(?:[1-9][0-9]{0,15}|none)?"
        />
        <p className="mt-1 text-xs text-ink-400">
          <Link href="/admin/quiz/history" className="text-blue-400 cricket-inline-action">
            Find batch IDs in Import History
          </Link>
          ; use none for untracked.
        </p>
      </div>
      <div className="sm:col-span-2 lg:col-span-4 border-t border-navy-700 pt-3">
        <p className="mb-2 font-semibold text-sm">Added date & time (IST)</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="fromDate" className={label}>
              From date
            </label>
            <input
              id="fromDate"
              type="date"
              name="fromDate"
              defaultValue={filters.fromDate}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="fromTime" className={label}>
              From time
            </label>
            <input
              id="fromTime"
              type="time"
              step="1"
              name="fromTime"
              defaultValue={filters.fromTime}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="toDate" className={label}>
              To date
            </label>
            <input
              id="toDate"
              type="date"
              name="toDate"
              defaultValue={filters.toDate}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="toTime" className={label}>
              To time (inclusive)
            </label>
            <input
              id="toTime"
              type="time"
              step="1"
              name="toTime"
              defaultValue={filters.toTime}
              className={field}
            />
          </div>
        </div>
        {now && (
          <div className="mt-3 flex flex-wrap gap-2">
            {istQuickDates(new Date(now)).map(({ label, fromDate, toDate }) => (
              <Link
                key={label}
                href={quizListHref(filters, {
                  fromDate,
                  toDate,
                  fromTime: '',
                  toTime: '',
                  page: 1,
                })}
                className="rounded-full border border-navy-700 px-3 py-1 text-xs text-blue-400 hover:bg-navy-800"
              >
                {label}
              </Link>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
        <button
          type="submit"
          className="rounded-md bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-400"
        >
          Apply filters
        </button>
        <Link
          href={filters.view === 'trash' ? '/admin/quiz?view=trash' : '/admin/quiz'}
          className="text-sm text-blue-400 hover:text-blue-300"
        >
          Reset
        </Link>
      </div>
    </form>
  )
}
