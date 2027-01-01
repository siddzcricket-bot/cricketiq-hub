'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { DIFFICULTIES, ERAS, FORMATS, hasAvailableQuiz, quizHref, type QuizAvailability, type QuizFilters } from '@/features/quiz/filters'

export default function QuizSelector({ rows, subjects }: { rows: QuizAvailability[]; subjects: { name: string; slug: string }[] }) {
  const [filters, setFilters] = useState<QuizFilters>({})
  const [count, setCount] = useState(10)
  const fields = [
    { key: 'subject', label: 'Category', options: subjects.map(({ name, slug }) => ({ label: name, value: slug })) },
    { key: 'format', label: 'Format', options: FORMATS },
    { key: 'era', label: 'Era', options: ERAS.map((era) => ({ label: era, value: era })) },
    { key: 'difficulty', label: 'Difficulty', options: DIFFICULTIES },
  ] as const

  return (
    <details className="quiz-selector rounded-2xl border border-navy-700 bg-navy-900">
      <summary className="flex list-none items-center gap-3 rounded-2xl p-4 sm:p-5">
        <span className="premium-module-icon premium-module-blue"><SlidersHorizontal size={22} aria-hidden="true" /></span>
        <div className="flex-1">
          <h2 className="font-bold">Practice</h2>
          <p className="mt-1 text-sm text-ink-400">Choose categories, eras and difficulty. No timer.</p>
        </div>
        <ChevronDown size={20} aria-hidden="true" className="quiz-selector-chevron" />
      </summary>
      <div className="quiz-selector-body border-t border-navy-700 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ key, label, options }) => (
            <label key={key} className="flex flex-col gap-2 text-sm font-semibold">
              {label}
              <select className="auction-field min-h-11 w-full" value={filters[key] ?? ''} onChange={(event) => setFilters((previous) => ({ ...previous, [key]: event.target.value || undefined }))}>
                <option value="">Any {label.toLowerCase()}</option>
                {options.map(({ label: text, value }) => (
                  <option key={value} value={value} disabled={!hasAvailableQuiz(rows, { ...filters, [key]: value })}>{text}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-semibold">Round length</legend>
          <div className="flex flex-wrap gap-2">
            {[5, 10, 15, 20].map((length) => (
              <button key={length} type="button" aria-pressed={count === length} className="quiz-length rounded-lg border px-4 py-2 text-sm font-semibold" onClick={() => setCount(length)}>{length} Questions</button>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="premium-secondary" onClick={() => { setFilters({}); setCount(10) }}>Reset Filters</button>
          <Link href={quizHref({ ...filters, mode: 'practice' }, count)} className="premium-cta">Start quiz <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </details>
  )
}
