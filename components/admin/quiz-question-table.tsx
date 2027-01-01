'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Download, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import SortHeader from './sort-header'
import ConfirmButton from './confirm-button'
import { manageQuizQuestions, type QuizPublicationState } from '@/features/admin/quiz-actions'
import {
  DIFFICULTIES,
  ERAS,
  QUIZ_COLUMN_LABELS,
  QUIZ_FORMATS,
  quizFilterFields,
  quizSortHref,
  quizListHref,
  type QuizListFilters,
  type QuizSortColumn,
} from '@/features/admin/quiz-list-params'
import type { AdminQuizRow, QuizCategory } from '@/features/admin/quiz-list'
import { istDate, istTime } from '@/features/admin/quiz-dates'

const rowButton =
  'rounded-md border border-navy-700 px-2.5 py-1 text-xs transition hover:bg-navy-800 disabled:opacity-50'
const actionButton =
  'inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold transition hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed'
const columns: QuizSortColumn[] = [
  'question',
  'category',
  'era',
  'format',
  'difficulty',
  'status',
  'created',
  'created_time',
  'batch',
  'updated',
]

export default function QuizQuestionTable({
  rows,
  total,
  filters,
  categories,
}: {
  rows: AdminQuizRow[]
  total: number
  filters: QuizListFilters
  categories: QuizCategory[]
}) {
  const [selected, setSelected] = useState<number[]>([])
  const [allMatching, setAllMatching] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [state, formAction, pending] = useActionState<QuizPublicationState, FormData>(
    manageQuizQuestions,
    {},
  )
  const wholePage = rows.length > 0 && rows.every((row) => selected.includes(row.id))
  const selectedCount = allMatching ? total : selected.length
  const chosen = rows.filter((row) => selected.includes(row.id))
  const canPublish = allMatching
    ? filters.status !== 'published'
    : chosen.some((row) => !row.is_published)
  const canUnpublish = allMatching
    ? filters.status !== 'draft'
    : chosen.some((row) => row.is_published)
  const trash = filters.view === 'trash'
  const disabled = pending || selectedCount === 0

  function clearSelection() {
    setSelected([])
    setAllMatching(false)
    setShowEdit(false)
  }

  function confirmationMessage(action: string, single = false) {
    const scope = single
      ? 'this question'
      : allMatching
        ? `all ${total.toLocaleString('en-IN')} questions matching the current filters`
        : `${selectedCount.toLocaleString('en-IN')} selected question(s)`
    if (action === 'purge') {
      return `Permanently delete ${scope}? Trashed questions with saved answers are protected. This cannot be undone.`
    }
    if (action === 'trash')
      return `Move ${scope} to Trash? They will be hidden from public quizzes and can be restored.`
    if (action === 'restore') return `Restore ${scope} as unpublished drafts?`
    return `${action === 'edit' ? 'Update classifications for' : action === 'publish' ? 'Publish' : 'Unpublish'} ${scope}?`
  }

  function exportQuestions() {
    const params = new URLSearchParams(quizFilterFields(filters))
    params.set('scope', allMatching ? 'matching' : 'selected')
    if (!allMatching) selected.forEach((id) => params.append('id', String(id)))
    // A file download needs normal browser navigation rather than an App Router transition.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/admin/quiz/export?' + params.toString()
  }

  return (
    <form action={formAction} className="space-y-3">
      {Object.entries({
        ...quizFilterFields(filters),
        scope: allMatching ? 'matching' : 'selected',
        expected: String(selectedCount),
      }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      <div className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-semibold" aria-live="polite">
              {selectedCount.toLocaleString('en-IN')} selected
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setAllMatching(false)
                  setSelected(rows.map((row) => row.id))
                }}
                className="text-blue-400 cricket-inline-action disabled:opacity-50"
              >
                Select This Page ({rows.length})
              </button>
              <button
                type="button"
                disabled={pending || allMatching}
                onClick={() => {
                  setAllMatching(true)
                  setSelected([])
                }}
                className="text-blue-400 cricket-inline-action disabled:opacity-50"
              >
                Select All {total.toLocaleString('en-IN')} Matching
              </button>
              <button
                type="button"
                disabled={pending || !selectedCount}
                onClick={clearSelection}
                className="text-ink-400 cricket-inline-action disabled:opacity-50"
              >
                Clear
              </button>
            </div>
            {allMatching && (
              <p className="text-xs text-status-warning">
                All matching rows across every page are selected.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {trash ? (
              <>
                <ConfirmButton
                  name="action"
                  value="restore"
                  disabled={disabled}
                  message={confirmationMessage('restore')}
                  className={actionButton + ' border-emerald-500/50 text-status-success'}
                >
                  <RotateCcw size={15} /> Bulk restore
                </ConfirmButton>
                <ConfirmButton
                  name="action"
                  value="purge"
                  disabled={disabled}
                  message={confirmationMessage('purge')}
                  confirmText="DELETE"
                  className={actionButton + ' border-red-500/50 text-status-error'}
                >
                  <Trash2 size={15} /> Permanently delete
                </ConfirmButton>
              </>
            ) : (
              <>
                <ConfirmButton
                  name="action"
                  value="publish"
                  disabled={disabled || !canPublish}
                  message={confirmationMessage('publish')}
                  className={actionButton + ' border-emerald-500/50 text-status-success'}
                >
                  Bulk publish
                </ConfirmButton>
                <ConfirmButton
                  name="action"
                  value="unpublish"
                  disabled={disabled || !canUnpublish}
                  message={confirmationMessage('unpublish')}
                  className={actionButton + ' border-orange-500/60 text-status-warning'}
                >
                  Bulk unpublish
                </ConfirmButton>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setShowEdit(!showEdit)}
                  className={actionButton + ' border-blue-500/50 text-blue-400'}
                >
                  <Pencil size={15} /> Bulk Edit
                </button>
                <ConfirmButton
                  name="action"
                  value="trash"
                  disabled={disabled}
                  message={confirmationMessage('trash')}
                  className={actionButton + ' border-red-500/50 text-status-error'}
                >
                  <Trash2 size={15} /> Bulk delete
                </ConfirmButton>
              </>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={exportQuestions}
              className={actionButton + ' border-navy-700 text-blue-400'}
            >
              <Download size={15} /> Export Selected
            </button>
          </div>
        </div>
        {!trash && showEdit && (
          <div className="space-y-3 rounded-lg border border-navy-700 bg-navy-950 p-4">
            <p className="text-sm font-semibold">
              Change classification for {selectedCount.toLocaleString('en-IN')} selected questions
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  name: 'category',
                  label: 'Category',
                  values: [
                    { value: '', label: 'Uncategorised' },
                    ...categories.map((category) => ({
                      value: String(category.id),
                      label: category.name,
                    })),
                  ],
                },
                {
                  name: 'era',
                  label: 'Era',
                  values: [
                    { value: '', label: 'Clear era' },
                    ...ERAS.map((value) => ({ value, label: value })),
                  ],
                },
                {
                  name: 'format',
                  label: 'Format',
                  values: [{ value: '', label: 'Clear format' }, ...QUIZ_FORMATS],
                },
                { name: 'difficulty', label: 'Difficulty', values: DIFFICULTIES },
              ].map(({ name, label, values }) => (
                <label key={name} className="text-xs text-ink-400">
                  {label}
                  <select
                    name={'edit_' + name}
                    defaultValue="keep"
                    disabled={pending}
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-900 p-2 text-sm text-ink-100"
                  >
                    <option value="keep">Keep Existing</option>
                    {values.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <ConfirmButton
              name="action"
              value="edit"
              disabled={disabled}
              message={confirmationMessage('edit')}
              className="rounded-md bg-blue-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Apply bulk changes
            </ConfirmButton>
          </div>
        )}
      </div>
      {pending && (
        <p role="status" className="text-sm text-ink-400">
          Updating questions…
        </p>
      )}
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-status-error"
        >
          {state.error}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-navy-700 bg-navy-900">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="border-b border-navy-700 bg-navy-800/60 text-ink-400">
            <tr>
              <th scope="col" className="p-3">
                <input
                  type="checkbox"
                  aria-label="Select All Questions on This Page"
                  checked={allMatching || wholePage}
                  disabled={pending || allMatching}
                  onChange={(event) => {
                    setAllMatching(false)
                    setSelected(event.target.checked ? rows.map((row) => row.id) : [])
                  }}
                />
              </th>
              {[...columns, ...(trash ? ['deleted' as const] : [])].map((column) => (
                <SortHeader
                  key={column}
                  label={QUIZ_COLUMN_LABELS[column]}
                  href={quizSortHref(filters, column)}
                  active={filters.sort === column}
                  direction={filters.dir}
                />
              ))}
              <th scope="col" className="p-3 text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const checked = allMatching || selected.includes(row.id)
              return (
                <tr
                  key={row.id}
                  className={`border-b border-navy-700 last:border-0 ${checked ? 'bg-blue-500/5' : ''}`}
                >
                  <td className="p-3">
                    <input
                      type="checkbox"
                      name="question_id"
                      value={row.id}
                      aria-label={`Select question ${row.id}`}
                      checked={checked}
                      disabled={pending || allMatching}
                      onChange={(event) => {
                        const next = event.target.checked
                        setSelected((current) =>
                          next ? [...current, row.id] : current.filter((id) => id !== row.id),
                        )
                      }}
                    />
                  </td>
                  <td className="min-w-64 p-3">
                    {trash ? (
                      <span className="font-semibold">{row.question_text}</span>
                    ) : (
                      <Link
                        href={`/admin/quiz/${row.id}/edit`}
                        className="font-semibold hover:text-orange-400"
                      >
                        {row.question_text}
                      </Link>
                    )}
                    <p className="mt-1 text-xs text-ink-400">#{row.id}</p>
                  </td>
                  <td className="p-3 text-ink-400">
                    {row.quiz_categories?.name ?? 'Uncategorised'}
                  </td>
                  <td className="p-3 text-ink-400">{row.era ?? '—'}</td>
                  <td className="p-3 text-ink-400">
                    {QUIZ_FORMATS.find((format) => format.value === row.format)?.label ?? '—'}
                  </td>
                  <td className="p-3 text-ink-400">
                    {DIFFICULTIES.find((difficulty) => difficulty.value === row.difficulty)
                      ?.label ?? row.difficulty}
                  </td>
                  <td className="p-3">
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${trash ? 'bg-red-500/10 text-status-error' : row.is_published ? 'bg-emerald-500/10 text-status-success' : 'bg-orange-500/10 text-status-warning'}`}
                    >
                      {trash ? 'Trash' : row.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap p-3 text-ink-400">{istDate(row.created_at)}</td>
                  <td className="whitespace-nowrap p-3 tabular-nums text-ink-400">
                    {istTime(row.created_at)}
                  </td>
                  <td className="whitespace-nowrap p-3">
                    {row.import_batch_id ? (
                      <Link
                        className="text-blue-400 cricket-inline-action"
                        href={quizListHref(filters, {
                          batch: String(row.import_batch_id),
                          page: 1,
                        })}
                      >
                        IMP-{row.import_batch_id}
                      </Link>
                    ) : (
                      <span className="text-xs text-ink-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3 text-ink-400">
                    {istDate(row.updated_at)}
                    <br />
                    <span className="text-xs">{istTime(row.updated_at)}</span>
                  </td>
                  {trash && (
                    <td className="whitespace-nowrap p-3 text-ink-400">
                      {row.deleted_at && (
                        <>
                          {istDate(row.deleted_at)}
                          <br />
                          <span className="text-xs">{istTime(row.deleted_at)}</span>
                        </>
                      )}
                    </td>
                  )}
                  <td className="p-3">
                    <div className="flex flex-wrap items-center justify-end gap-2 min-w-36">
                      {trash ? (
                        <>
                          <ConfirmButton
                            name="rowAction"
                            value={`restore:${row.id}`}
                            disabled={pending}
                            message={confirmationMessage('restore', true)}
                            className={rowButton}
                          >
                            Restore
                          </ConfirmButton>
                          <ConfirmButton
                            name="rowAction"
                            value={`purge:${row.id}`}
                            disabled={pending}
                            message={confirmationMessage('purge', true)}
                            confirmText="DELETE"
                            className={rowButton + ' text-status-error'}
                          >
                            Permanently delete
                          </ConfirmButton>
                        </>
                      ) : (
                        <>
                          <Link href={`/admin/quiz/${row.id}/edit`} className={rowButton}>
                            Edit
                          </Link>
                          <button
                            type="submit"
                            name="rowAction"
                            value={`${row.is_published ? 'unpublish' : 'publish'}:${row.id}`}
                            disabled={pending}
                            className={rowButton}
                          >
                            {row.is_published ? 'Unpublish' : 'Publish'}
                          </button>
                          <ConfirmButton
                            name="rowAction"
                            value={`trash:${row.id}`}
                            disabled={pending}
                            message={confirmationMessage('trash', true)}
                            className={rowButton + ' text-status-error'}
                          >
                            Delete
                          </ConfirmButton>
                        </>
                      )}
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
