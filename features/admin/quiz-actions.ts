'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from './auth'
import { DIFFICULTIES, ERAS, QUIZ_FORMATS, quizConditions, quizListHref, parsePublicationRequest, validId } from './quiz-list-params'

export type QuizFormState = { error?: string; values?: Record<string, string> }
export type QuizPublicationState = { error?: string }

function revalidateQuiz() {
  revalidatePath('/admin')
  revalidatePath('/admin/quiz')
  revalidatePath('/quiz')
  revalidatePath('/quiz/play')
}

// Creation and editing both write question, options and answer key atomically.
export async function saveQuestion(_prev: QuizFormState, form: FormData): Promise<QuizFormState> {
  const { supabase } = await requireAdmin()
  const keys = ['id', 'question', 'option1', 'option2', 'option3', 'option4', 'correct',
    'explanation', 'category_id', 'era', 'format', 'difficulty', 'status']
  const values = Object.fromEntries(keys.map((key) => [key, String(form.get(key) ?? '').trim()]))
  const fail = (error: string): QuizFormState => ({ error, values })

  const options = [values.option1, values.option2, values.option3, values.option4]
  if (!values.question || !values.explanation || options.some((option) => !option)) {
    return fail('Enter the question, all four answer options and an explanation.')
  }
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) {
    return fail('All four options must be different.')
  }
  if (!/^[1-4]$/.test(values.correct) ||
      (values.id && !validId(values.id)) ||
      (values.category_id && !validId(values.category_id)) ||
      (values.era && !ERAS.some((value) => value === values.era)) ||
      (values.format && !QUIZ_FORMATS.some((option) => option.value === values.format)) ||
      !DIFFICULTIES.some((option) => option.value === values.difficulty) ||
      !['draft', 'published'].includes(values.status)) {
    return fail('Check the answer, category, era, format, difficulty and status.')
  }

  const p = {
    question: values.question, options, correct: Number(values.correct),
    explanation: values.explanation, category_id: values.category_id,
    era: values.era, format: values.format, difficulty: values.difficulty,
    published: values.status === 'published',
  }

  const { error } = values.id
    ? await supabase.rpc('admin_update_quiz', { p_id: Number(values.id), p })
    : await supabase.rpc('admin_create_quiz', { p })

  if (error) return fail(error.message)
  revalidateQuiz()
  redirect('/admin/quiz?notice=saved')
}

// A single UPDATE changes exactly the requested scope, with no 1,000-row read limit.
// No questions, options, or saved answers are removed by publishing or unpublishing.
export async function setQuizPublication(
  _prev: QuizPublicationState,
  form: FormData,
): Promise<QuizPublicationState> {
  const { supabase } = await requireAdmin()
  const publication = parsePublicationRequest(form)
  if ('error' in publication) return publication
  const { filters, published, scope, ids } = publication

  let request = supabase.from('quiz_questions')
    .update({ is_published: published, updated_at: new Date().toISOString() }, { count: 'exact' })
    .neq('is_published', published)

  // Reapply the current filters to selected IDs too, so stale selections cannot
  // unexpectedly change questions that moved out of the selected filter.
  for (const { column, operator, value } of quizConditions(filters)) {
    request = request.filter(column, operator, value)
  }
  if (scope === 'selected') request = request.in('id', ids)

  const { count, error } = await request
  if (error) return { error: `Could not update questions: ${error.message}` }

  revalidateQuiz()
  const href = quizListHref(filters, { page: 1 })
  const query = new URLSearchParams({ notice: published ? 'published' : 'unpublished', changed: String(count ?? 0) })
  redirect(`${href}${href.includes('?') ? '&' : '?'}${query}`)
}
