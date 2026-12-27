'use client'

import { useActionState } from 'react'
import { manageQuizQuestions } from '@/features/admin/quiz-actions'
import ConfirmButton from './confirm-button'
import { parseQuizFilters, quizFilterFields } from '@/features/admin/quiz-list-params'

const button =
  'rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40 hover:bg-navy-800'

// Share the same guarded actions with the question bank. A batch action is
// scoped to its unique ID, rather than a potentially ambiguous timestamp.
export function QuizBatchControls({
  batch,
  count,
  open,
}: {
  batch: string
  count: number
  open: boolean
}) {
  const [state, action, pending] = useActionState(manageQuizQuestions, {})
  return (
    <form action={action} className="space-y-2">
      {Object.entries({
        ...quizFilterFields(parseQuizFilters({ batch })),
        scope: 'matching',
        expected: String(count),
      }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['publish', 'Publish batch', 'border-emerald-500/50 text-status-success'],
            ['unpublish', 'Unpublish batch', 'border-orange-500/50 text-status-warning'],
            ['trash', 'Delete batch', 'border-red-500/50 text-status-error'],
          ] as const
        ).map(([value, label, color]) => (
          <ConfirmButton
            key={value}
            name="action"
            value={value}
            disabled={pending || open || !count}
            message={
              value === 'trash'
                ? `Move all ${count} active questions from batch #${batch} to Trash?`
                : `${label} (#${batch}, ${count} active questions)?`
            }
            className={button + ' ' + color}
          >
            {label}
          </ConfirmButton>
        ))}
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-status-error">
          {state.error}
        </p>
      )}
    </form>
  )
}

export function QuizDuplicateDelete({ id }: { id: number }) {
  const [state, action, pending] = useActionState(manageQuizQuestions, {})
  return (
    <form action={action} className="space-y-1">
      {Object.entries(quizFilterFields(parseQuizFilters({}))).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <ConfirmButton
        name="rowAction"
        value={'trash:' + id}
        disabled={pending}
        message={`Move question #${id} to Trash? You can restore it later.`}
        className={button + ' border-red-500/50 text-status-error'}
      >
        Move to Trash
      </ConfirmButton>
      {state.error && (
        <p role="alert" className="text-xs text-status-error">
          {state.error}
        </p>
      )}
    </form>
  )
}
