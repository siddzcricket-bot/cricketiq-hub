'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { saveQuestion, type QuizFormState } from '@/features/admin/quiz-actions'
import { DIFFICULTIES, ERAS, QUIZ_FORMATS } from '@/features/admin/quiz-list-params'
import { QUIZ_COUNTRIES } from '@/features/quiz/countries'
import type { QuizCategory } from '@/features/admin/quiz-list'

export type QuizFormQuestion = {
  id: number
  question_text: string
  explanation: string
  category_id: number | null
  era: string | null
  format: string | null
  difficulty: string
  is_published: boolean
  options: string[]
  country_override?: string[] | null
  country_codes?: string[]
  correct: number | null
}

const field =
  'w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 text-sm outline-none focus:border-blue-500'
const label = 'mb-1 block text-sm text-ink-400'

export default function QuizQuestionForm({
  question,
  categories,
}: {
  question?: QuizFormQuestion
  categories: QuizCategory[]
}) {
  const [state, formAction, pending] = useActionState<QuizFormState, FormData>(saveQuestion, {})
  const v = state.values ?? {
    id: question ? String(question.id) : '',
    question: question?.question_text ?? '',
    explanation: question?.explanation ?? '',
    option1: question?.options[0] ?? '',
    option2: question?.options[1] ?? '',
    option3: question?.options[2] ?? '',
    option4: question?.options[3] ?? '',
    correct: question ? String(question.correct ?? '') : '',
    category_id: String(question?.category_id ?? ''),
    era: question?.era ?? '',
    format: question?.format ?? '',
    difficulty: question?.difficulty ?? 'beginner',
    country_mode: question?.country_override == null ? 'auto' : 'manual',
    country_override: (question?.country_override ?? question?.country_codes ?? []).join(','),
  }

  return (
    <form action={formAction} className="grid gap-6 lg:grid-cols-3">
      <input type="hidden" name="id" value={v.id} />
      <div className="space-y-5 lg:col-span-2">
        <div>
          <label htmlFor="question" className={label}>
            Question
          </label>
          <textarea
            id="question"
            name="question"
            rows={4}
            defaultValue={v.question}
            required
            className={field}
          />
        </div>
        <fieldset className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <legend className="px-1 text-sm font-semibold">Answer options</legend>
          {(['option1', 'option2', 'option3', 'option4'] as const).map((key, index) => (
            <div key={key}>
              <label htmlFor={key} className={label}>
                Option {String.fromCharCode(65 + index)}
              </label>
              <input id={key} name={key} defaultValue={v[key]} required className={field} />
            </div>
          ))}
          <div>
            <label htmlFor="correct" className={label}>
              Correct answer
            </label>
            <select id="correct" name="correct" required defaultValue={v.correct} className={field}>
              <option value="">Select the correct option</option>
              {[1, 2, 3, 4].map((option) => (
                <option key={option} value={option}>
                  Option {String.fromCharCode(64 + option)}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        <div>
          <label htmlFor="explanation" className={label}>
            Answer explanation
          </label>
          <textarea
            id="explanation"
            name="explanation"
            rows={5}
            defaultValue={v.explanation}
            required
            className={field}
          />
        </div>
      </div>
      <aside className="space-y-5">
        <div className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <p className="text-sm text-ink-400">
            Current status:{' '}
            <strong className={question?.is_published ? 'text-green-400' : 'text-orange-400'}>
              {question ? (question.is_published ? 'Published' : 'Draft') : 'New'}
            </strong>
          </p>
          <button
            type="submit"
            name="status"
            value="published"
            disabled={pending}
            className="w-full rounded-md bg-orange-500 px-4 py-2 font-semibold text-white transition hover:bg-orange-400 disabled:opacity-60"
          >
            {pending ? 'Saving…' : 'Save & publish'}
          </button>
          <button
            type="submit"
            name="status"
            value="draft"
            disabled={pending}
            className="w-full rounded-md border border-navy-700 px-4 py-2 font-semibold transition hover:bg-navy-800 disabled:opacity-60"
          >
            Save as draft
          </button>
          <Link
            href="/admin/quiz"
            className="block text-center text-sm text-blue-400 hover:text-blue-300"
          >
            Cancel
          </Link>
          {state.error && (
            <p role="alert" className="text-sm text-red-400">
              {state.error}
            </p>
          )}
        </div>
        <div className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Country quiz tags</legend>
            <label className="block text-sm"><input type="radio" name="country_mode" value="auto" defaultChecked={v.country_mode !== 'manual'} /> Automatic from question and explanation</label>
            <label className="block text-sm"><input type="radio" name="country_mode" value="manual" defaultChecked={v.country_mode === 'manual'} /> Use selected countries instead</label>
            <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-navy-700 p-2">
              {QUIZ_COUNTRIES.map((team) => (
                <label key={team.code} className="flex items-center gap-2 text-xs">
                  <input type="checkbox" name="country_override" value={team.code} defaultChecked={(v.country_override ?? '').split(',').includes(team.code)} />
                  {team.name}
                </label>
              ))}
            </div>
            <p className="text-xs text-ink-400">Manual selection replaces automatic tags. Select none to exclude this question from country quizzes.</p>
          </fieldset>
          <div>
            <label htmlFor="category_id" className={label}>
              Category
            </label>
            <select
              id="category_id"
              name="category_id"
              defaultValue={v.category_id}
              className={field}
            >
              <option value="">None</option>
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
            <select id="era" name="era" defaultValue={v.era} className={field}>
              <option value="">None</option>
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
            <select id="format" name="format" defaultValue={v.format} className={field}>
              <option value="">None</option>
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
            <select id="difficulty" name="difficulty" defaultValue={v.difficulty} className={field}>
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty.value} value={difficulty.value}>
                  {difficulty.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </aside>
    </form>
  )
}
