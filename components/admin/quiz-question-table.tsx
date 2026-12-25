'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import SortHeader from './sort-header'
import { setQuizPublication, type QuizPublicationState } from '@/features/admin/quiz-actions'
import { DIFFICULTIES, QUIZ_COLUMN_LABELS, QUIZ_FORMATS, quizSortHref, type QuizListFilters, type QuizSortColumn } from '@/features/admin/quiz-list-params'
import type { AdminQuizRow } from '@/features/admin/quiz-list'
import { formatDate } from '@/lib/format-date'

const rowButton = 'rounded-md border border-navy-700 px-2.5 py-1 text-xs transition hover:bg-navy-800 disabled:opacity-50'
const columns: QuizSortColumn[] = ['question', 'category', 'era', 'format', 'difficulty', 'status', 'updated']

export default function QuizQuestionTable({ rows, total, filters }: {
  rows: AdminQuizRow[]
  total: number
  filters: QuizListFilters
}) {
  const [selected, setSelected] = useState<number[]>([])
  const [allMatching, setAllMatching] = useState(false)
  const [state, formAction, pending] = useActionState<QuizPublicationState, FormData>(setQuizPublication, {})
  const wholePage = rows.length > 0 && rows.every((row) => selected.includes(row.id))
  const selectedCount = allMatching ? total : selected.length
  const chosen = rows.filter((row) => selected.includes(row.id))
  const canPublish = allMatching ? filters.status !== 'published' : chosen.some((row) => !row.is_published)
  const canUnpublish = allMatching ? filters.status !== 'draft' : chosen.some((row) => row.is_published)

  function clearSelection() {
    setSelected([])
    setAllMatching(false)
  }

  function confirmBulk(action: string) {
    const scope = allMatching
      ? `all questions matching the current filters (currently ${total})`
      : `${selectedCount} selected question(s)`
    return window.confirm(`${action} ${scope}? Questions and saved quiz history will not be deleted.`)
  }

  return (
    <form action={formAction} className="space-y-3">
      {/* Submit the current filters, even when the selection spans every page. */}
      {Object.entries({
        q: filters.q, status: filters.status, category: filters.category,
        era: filters.era, format: filters.format, difficulty: filters.difficulty,
        sort: `${filters.sort}_${filters.dir}`, scope: allMatching ? 'matching' : 'selected',
      }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
        <div className="space-y-1">
          <p className="font-semibold" aria-live="polite">{selectedCount} selected</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <button type="button" disabled={pending} onClick={() => {
              setAllMatching(false)
              setSelected(rows.map((row) => row.id))
            }} className="text-blue-400 hover:text-blue-300 disabled:opacity-50">Select this page ({rows.length})</button>
            <button type="button" disabled={pending || allMatching} onClick={() => {
              setAllMatching(true)
              setSelected([])
            }} className="text-blue-400 hover:text-blue-300 disabled:opacity-50">Select all {total} matching</button>
            <button type="button" disabled={pending || selectedCount === 0} onClick={clearSelection} className="text-ink-400 hover:text-white disabled:opacity-50">Clear</button>
          </div>
          {allMatching && <p className="text-xs text-orange-400">All matching questions across every page are selected. Select this page or clear to choose individual questions.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="publication" value="publish"
            disabled={pending || selectedCount === 0 || !canPublish}
            onClick={(event) => { if (!confirmBulk('Publish')) event.preventDefault() }}
            className="rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-500 disabled:opacity-50">
            Bulk publish
          </button>
          <button type="submit" name="publication" value="unpublish"
            disabled={pending || selectedCount === 0 || !canUnpublish}
            onClick={(event) => { if (!confirmBulk('Unpublish')) event.preventDefault() }}
            className="rounded-md border border-orange-500/60 px-4 py-2 text-sm font-semibold text-orange-400 hover:bg-orange-500/10 disabled:opacity-50">
            Bulk unpublish
          </button>
        </div>
      </div>
      {pending && <p role="status" className="text-sm text-ink-400">Updating publication status…</p>}
      {state.error && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">{state.error}</p>}

      <div className="overflow-x-auto rounded-xl border border-navy-700 bg-navy-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-navy-700 text-ink-400">
            <tr>
              <th scope="col" className="p-3">
                <input type="checkbox" aria-label="Select all questions on this page"
                  checked={allMatching || wholePage} disabled={pending || allMatching}
                  onChange={(event) => {
                    setAllMatching(false)
                    setSelected(event.target.checked ? rows.map((row) => row.id) : [])
                  }} />
              </th>
              {columns.map((column) => (
                <SortHeader key={column} label={QUIZ_COLUMN_LABELS[column]}
                  href={quizSortHref(filters, column)} active={filters.sort === column} direction={filters.dir} />
              ))}
              <th scope="col" className="p-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const checked = allMatching || selected.includes(row.id)
              return (
                <tr key={row.id} className={`border-b border-navy-700 last:border-0 ${checked ? 'bg-blue-500/5' : ''}`}>
                  <td className="p-3">
                    <input type="checkbox" name="question_id" value={row.id}
                      aria-label={`Select question ${row.id}`}
                      checked={checked} disabled={pending || allMatching}
                      onChange={(event) => {
                        const isChecked = event.target.checked
                        setSelected((current) => isChecked
                          ? [...current, row.id]
                          : current.filter((id) => id !== row.id))
                      }} />
                  </td>
                  <td className="min-w-64 p-3">
                    <Link href={`/admin/quiz/${row.id}/edit`} className="font-semibold hover:text-orange-400">{row.question_text}</Link>
                    <p className="mt-1 text-xs text-ink-400">#{row.id}</p>
                  </td>
                  <td className="p-3 text-ink-400">{row.quiz_categories?.name ?? 'Uncategorised'}</td>
                  <td className="p-3 text-ink-400">{row.era ?? '—'}</td>
                  <td className="p-3 text-ink-400">{QUIZ_FORMATS.find((format) => format.value === row.format)?.label ?? '—'}</td>
                  <td className="p-3 text-ink-400">{DIFFICULTIES.find((difficulty) => difficulty.value === row.difficulty)?.label ?? row.difficulty}</td>
                  <td className="p-3">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${row.is_published ? 'bg-green-500/15 text-green-400' : 'bg-orange-500/15 text-orange-400'}`}>
                      {row.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap p-3 text-ink-400">{formatDate(row.updated_at)}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Link href={`/admin/quiz/${row.id}/edit`} className={rowButton}>Edit</Link>
                      <button type="submit" name="rowAction" value={`${row.is_published ? 'unpublish' : 'publish'}:${row.id}`} disabled={pending} className={rowButton}>
                        {row.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </form>
  )
}
