'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from './auth'
import { isQuizCountry } from '@/features/quiz/countries'
import {
  DIFFICULTIES,
  ERAS,
  QUIZ_FORMATS,
  quizManagementFilters,
  quizListHref,
  parseManagementRequest,
  validId,
} from './quiz-list-params'

export type QuizFormState = { error?: string; values?: Record<string, string> }
export type QuizPublicationState = { error?: string }

function revalidateQuiz() {
  revalidatePath('/admin')
  revalidatePath('/admin/quiz')
  revalidatePath('/quiz')
  revalidatePath('/quiz/play')
  revalidatePath('/admin/quiz/history')
  revalidatePath('/admin/quiz/activity')
  revalidatePath('/admin/quiz/duplicates')
}

// Creation and editing both write question, options and answer key atomically.
export async function saveQuestion(_prev: QuizFormState, form: FormData): Promise<QuizFormState> {
  const { supabase } = await requireAdmin()
  const keys = [
    'id',
    'question',
    'option1',
    'option2',
    'option3',
    'option4',
    'correct',
    'explanation',
    'category_id',
    'era',
    'format',
    'difficulty',
    'status',
    'country_mode',
  ]
  const values = Object.fromEntries(keys.map((key) => [key, String(form.get(key) ?? '').trim()]))
  const countries = [...new Set(form.getAll('country_override').map(String))]
  values.country_override = countries.join(',')
  const fail = (error: string): QuizFormState => ({ error, values })
  if (countries.some((country) => !isQuizCountry(country))) return fail('Choose valid country tags.')

  const options = [values.option1, values.option2, values.option3, values.option4]
  if (!values.question || !values.explanation || options.some((option) => !option)) {
    return fail('Enter the question, all four answer options and an explanation.')
  }
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) {
    return fail('All four options must be different.')
  }
  if (
    !/^[1-4]$/.test(values.correct) ||
    (values.id && !validId(values.id)) ||
    (values.category_id && !validId(values.category_id)) ||
    (values.era && !ERAS.some((value) => value === values.era)) ||
    (values.format && !QUIZ_FORMATS.some((option) => option.value === values.format)) ||
    !DIFFICULTIES.some((option) => option.value === values.difficulty) ||
    !['draft', 'published'].includes(values.status)
  ) {
    return fail('Check the answer, category, era, format, difficulty and status.')
  }

  const p = {
    question: values.question,
    options,
    correct: Number(values.correct),
    explanation: values.explanation,
    category_id: values.category_id,
    era: values.era,
    format: values.format,
    difficulty: values.difficulty,
    published: values.status === 'published',
    country_override: values.country_mode === 'manual' ? countries : null,
  }

  const { error } = await supabase.rpc('admin_save_managed_quiz', {
    p_id: values.id ? Number(values.id) : null,
    p,
  })
  if (error) return fail(error.message)
  revalidateQuiz()
  redirect('/admin/quiz?notice=saved')
}

// All publication, classification and deletion actions share one transactional RPC.
export async function manageQuizQuestions(
  _prev: QuizPublicationState,
  form: FormData,
): Promise<QuizPublicationState> {
  const { supabase } = await requireAdmin()
  const request = parseManagementRequest(form)
  if ('error' in request) return request

  const { filters, action, scope, ids, expected, changes } = request
  const { data, error } = await supabase.rpc('admin_manage_quiz_questions', {
    p_action: action,
    p_filters: quizManagementFilters(filters),
    p_scope: scope,
    p_ids: ids.map(Number),
    p_expected: expected,
    p_changes: changes,
  })
  if (error) return { error: error.message }
  const result = data as { affected: number; blocked: number } | null
  if (!result) return { error: 'No operation result was returned.' }

  revalidateQuiz()
  const href = quizListHref(filters, { page: 1 })
  const query = new URLSearchParams({
    notice: action,
    changed: String(result.affected),
    blocked: String(result.blocked),
  })
  redirect(`${href}${href.includes('?') ? '&' : '?'}${query}`)
}

export async function stopQuizImport(form: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(form.get('batch_id') ?? '')
  if (!validId(id)) throw new Error('Invalid import batch')
  const { error } = await supabase.rpc('admin_stop_quiz_import', { p_batch_id: Number(id) })
  if (error) throw new Error(error.message)
  revalidateQuiz()
  redirect('/admin/quiz/history')
}
