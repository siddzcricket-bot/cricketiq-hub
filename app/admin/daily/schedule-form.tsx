'use client'
import { useActionState, useState } from 'react'
import { scheduleDaily } from '@/features/games/activity-actions'
import { DIFFICULTIES } from '@/features/quiz/filters'
import { panel, field, primary, Notice } from '@/components/auction/ui'
export default function ScheduleForm({
  today,
  categories,
}: {
  today: string
  categories: { id: number; name: string }[]
}) {
  const [state, action, pending] = useActionState(scheduleDaily, {})
  const [manual, setManual] = useState(false)
  return (
    <form action={action} className={panel + ' space-y-4'}>
      <h2 className="text-xl font-bold">Schedule or Override an Upcoming Challenge</h2>
      <div className="grid sm:grid-cols-3 gap-3">
        <label>
          Challenge Date (IST)
          <input
            name="date"
            required
            type="date"
            min={today}
            defaultValue={today}
            className={field + ' block w-full'}
          />
        </label>
        <label>
          Question Category
          <select name="category" className={field + ' block w-full'} disabled={manual}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (#{c.id})
              </option>
            ))}
          </select>
        </label>
        <label>
          Difficulty
          <select name="difficulty" className={field + ' block w-full'} disabled={manual}>
            <option value="">Mixed</option>
            {DIFFICULTIES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex gap-2">
        <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />{' '}
        Manually Select Ten Quiz Question IDs
      </label>
      {manual && (
        <label className="block">
          Question IDs (Comma or Space Separated)
          <textarea
            name="question_ids"
            required
            className={field + ' block w-full'}
            rows={3}
            placeholder="12, 34, 56, ..."
          />
          <p className="text-xs text-ink-400 mt-1">
            Use published question IDs from the Quiz CMS. Exactly ten distinct IDs are required.
          </p>
        </label>
      )}
      <p className="text-xs text-ink-400">
        Changes are allowed until the first visit starts the scheduled challenge. Without an
        override, CricketIQ automatically selects ten questions and prioritizes those not used in
        the last 30 days.
      </p>
      {state.error && <Notice error>{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      <button className={primary} disabled={pending}>
        {pending ? 'Saving…' : 'Save schedule'}
      </button>
    </form>
  )
}
