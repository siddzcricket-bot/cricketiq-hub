import type { SupabaseClient } from '@supabase/supabase-js'
import { ADMIN_PAGE_SIZE } from './list-params'
import {
  quizConditions,
  quizManagementFilters,
  type QuizListFilters,
  type QuizSortColumn,
} from './quiz-list-params'

export type AdminQuizRow = {
  id: number
  question_text: string
  category_id: number | null
  quiz_categories: { name: string } | null
  era: string | null
  format: string | null
  difficulty: string
  is_published: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
  import_batch_id: number | null
}

export type QuizCategory = { id: number; name: string; type: string; is_active: boolean }

const SORT_FIELDS: Record<QuizSortColumn, string> = {
  question: 'question_text',
  category: 'quiz_categories(name)',
  era: 'era',
  format: 'format',
  difficulty: 'difficulty',
  status: 'is_published',
  created: 'created_at',
  created_time: 'created_at',
  updated: 'updated_at',
  deleted: 'deleted_at',
  batch: 'import_batch_id',
}

export async function getAdminQuizQuestions(supabase: SupabaseClient, filters: QuizListFilters) {
  const from = (filters.page - 1) * ADMIN_PAGE_SIZE
  let request = supabase
    .from('quiz_questions')
    .select(
      'id, question_text, category_id, quiz_categories(name), era, format, difficulty, is_published, created_at, updated_at, deleted_at, import_batch_id',
      { count: 'exact' },
    )

  for (const { column, operator, value } of quizConditions(filters)) {
    request = request.filter(column, operator, value)
  }

  const { data, count, error } = await request
    .order(SORT_FIELDS[filters.sort], { ascending: filters.dir === 'asc', nullsFirst: false })
    .order('id', { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE - 1)

  if (error?.code === 'PGRST103') return { rows: [] as AdminQuizRow[], total: 0 }
  if (error) throw new Error(`Could not load quiz questions: ${error.message}`)
  return { rows: (data ?? []) as unknown as AdminQuizRow[], total: count ?? 0 }
}

export async function getQuizCategories(supabase: SupabaseClient): Promise<QuizCategory[]> {
  const { data, error } = await supabase
    .from('quiz_categories')
    .select('id, name, type, is_active')
    .order('name')
    .order('id')
  if (error) throw new Error('Could not load quiz categories')
  return (data ?? []) as QuizCategory[]
}

// Like Articles, category counts follow the other filters, ignoring only category and page.
export async function getQuizCategoryTabs(supabase: SupabaseClient, filters: QuizListFilters) {
  const [categories, counts] = await Promise.all([
    getQuizCategories(supabase),
    supabase.rpc('admin_quiz_management_counts', { p_filters: quizManagementFilters(filters) }),
  ])
  if (counts.error) throw new Error(`Could not load quiz category counts: ${counts.error.message}`)

  const totals = new Map<number | null, number>()
  for (const row of (counts.data ?? []) as { category_id: number | null; total: number }[]) {
    totals.set(row.category_id, Number(row.total))
  }
  return {
    total: [...totals.values()].reduce((sum, value) => sum + value, 0),
    uncategorised: totals.get(null) ?? 0,
    categories: categories.map((category) => ({
      ...category,
      count: totals.get(category.id) ?? 0,
    })),
  }
}

export async function getQuizAdminTotals(supabase: SupabaseClient) {
  const [all, published, drafts, trash] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', true)
      .is('deleted_at', null),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', false)
      .is('deleted_at', null),
    supabase
      .from('quiz_questions')
      .select('id', { count: 'exact', head: true })
      .not('deleted_at', 'is', null),
  ])
  if (all.error || published.error || drafts.error || trash.error)
    throw new Error('Could not load quiz totals')
  return {
    all: all.count ?? 0,
    published: published.count ?? 0,
    drafts: drafts.count ?? 0,
    trash: trash.count ?? 0,
  }
}
