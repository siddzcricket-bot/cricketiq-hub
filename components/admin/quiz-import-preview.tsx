'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { QuizCategory } from '@/features/admin/quiz-list'
import type { QuizImportResult, ValidatedQuestion } from '@/features/admin/quiz-import-validation'

export type ImportRowResult = QuizImportResult & { line: number }
type Filter = 'all' | 'ready' | 'issues' | 'imported'

const PAGE_SIZE = 20
const pageButton =
  'inline-flex items-center gap-1 rounded-lg border border-navy-700 px-3 py-2 text-sm font-medium hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-40'

export default function QuizImportPreview({
  rows,
  results,
  categories,
}: {
  rows: ValidatedQuestion[]
  results: ImportRowResult[]
  categories: QuizCategory[]
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const byLine = useMemo(() => new Map(results.map((result) => [result.line, result])), [results])
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [String(category.id), category.name])),
    [categories],
  )
  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        const result = byLine.get(row.line)
        const matchesStatus =
          filter === 'all' ||
          (filter === 'ready' && !row.issues.length && !result) ||
          (filter === 'issues' && (row.issues.length > 0 || result?.ok === false)) ||
          (filter === 'imported' && result?.ok === true)
        return (
          matchesStatus &&
          (!search.trim() ||
            `${row.line} ${row.record.question} ${row.record.category_id}`
              .toLowerCase()
              .includes(search.trim().toLowerCase()))
        )
      }),
    [rows, byLine, filter, search],
  )

  const counts = useMemo(() => {
    const imported = results.filter((result) => result.ok).length
    const issues = rows.filter(
      (row) => row.issues.length > 0 || byLine.get(row.line)?.ok === false,
    ).length
    return { all: rows.length, ready: rows.length - issues - imported, issues, imported }
  }, [rows, results, byLine])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const offset = (currentPage - 1) * PAGE_SIZE
  const displayed = filtered.slice(offset, offset + PAGE_SIZE)
  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All rows' },
    { id: 'ready', label: 'Ready' },
    { id: 'issues', label: 'Issues' },
    { id: 'imported', label: 'Imported' },
  ]

  return (
    <section className="overflow-hidden rounded-xl border border-navy-700 bg-navy-900">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div>
          <h2 className="text-lg font-bold">Question preview</h2>
          <p className="mt-1 text-sm text-ink-400">
            Expand a question to inspect its answer, options and explanation.
          </p>
        </div>
        <label className="relative w-full sm:w-64">
          <Search size={17} className="pointer-events-none absolute left-3 top-3 text-ink-400" />
          <input
            type="search"
            aria-label="Search imported question rows"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search question or line..."
            className="w-full rounded-lg border border-navy-700 bg-navy-950 py-2.5 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-1 border-b border-navy-700 px-5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={filter === tab.id}
            onClick={() => {
              setFilter(tab.id)
              setPage(1)
            }}
            className={`border-b-2 px-3 py-3 text-sm font-medium transition ${filter === tab.id ? 'border-blue-500 text-blue-400' : 'border-transparent text-ink-400 hover:text-ink-100'}`}
          >
            {tab.label}{' '}
            <span className="ml-1 text-xs tabular-nums">
              ({counts[tab.id].toLocaleString('en-IN')})
            </span>
          </button>
        ))}
      </div>
      {displayed.length === 0 ? (
        <div className="p-10 text-center text-sm text-ink-400">No rows match these filters.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-navy-800/65 text-xs text-ink-400">
              <tr>
                <th scope="col" className="w-20 px-5 py-3 font-semibold">
                  CSV line
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Question
                </th>
                <th scope="col" className="w-48 px-4 py-3 font-semibold">
                  Classification
                </th>
                <th scope="col" className="w-64 px-4 py-3 font-semibold">
                  Validation / import status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700">
              {displayed.map((row) => {
                const result = byLine.get(row.line)
                const issues = [...row.issues, ...(result && !result.ok ? [result.message] : [])]
                const record = row.record
                const options = [record.option_a, record.option_b, record.option_c, record.option_d]
                return (
                  <tr key={row.line} className="align-top hover:bg-navy-800/25">
                    <td className="px-5 py-4 tabular-nums text-ink-400">{row.line}</td>
                    <td className="px-4 py-4">
                      <details>
                        <summary className="cursor-pointer break-words font-semibold leading-relaxed hover:text-blue-400">
                          {record.question || '(Missing question)'}
                        </summary>
                        <div className="mt-3 space-y-1 rounded-lg border border-navy-700 bg-navy-950 p-3 text-sm">
                          {options.map((option, index) => {
                            const letter = 'ABCD'[index]
                            return (
                              <p
                                key={letter}
                                className={`break-words ${record.correct === letter ? 'font-semibold text-status-success' : ''}`}
                              >
                                {letter}. {option || '—'}
                                {record.correct === letter && ' ✓'}
                              </p>
                            )
                          })}
                          <p className="mt-2 border-t border-navy-700 pt-2 text-ink-400">
                            <strong>Explanation:</strong> {record.explanation || '—'}
                          </p>
                        </div>
                      </details>
                    </td>
                    <td className="px-4 py-4 text-xs leading-relaxed">
                      <span className="font-medium text-ink-100">
                        {record.category_id
                          ? (categoryNames.get(record.category_id) ?? `ID ${record.category_id}`)
                          : 'Uncategorised'}
                      </span>
                      <p className="mt-1 capitalize text-ink-400">
                        {[
                          record.era || 'No era',
                          record.format?.replaceAll('_', ' ') || 'No format',
                          record.difficulty || 'beginner',
                        ].join(' · ')}
                      </p>
                      {record.category_id && (
                        <p className="mt-1 text-ink-400">Category ID: {record.category_id}</p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {issues.length ? (
                        <div className="space-y-1">
                          <span className="inline-flex rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-status-error">
                            {result ? 'Import failed' : 'Needs attention'}
                          </span>
                          {issues.map((issue, i) => (
                            <p
                              key={i}
                              className="break-words text-xs leading-relaxed text-status-error"
                            >
                              {issue}
                            </p>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-status-success">
                          {result?.ok ? 'Imported' : 'Ready'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-700 px-5 py-4 text-sm">
        <span className="text-ink-400">
          {filtered.length
            ? `${offset + 1}–${offset + displayed.length} of ${filtered.length.toLocaleString('en-IN')} rows`
            : '0 rows'}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
            className={pageButton}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span className="text-xs tabular-nums text-ink-400">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage(currentPage + 1)}
            className={pageButton}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  )
}
