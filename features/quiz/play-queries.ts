import { createPublicClient } from '@/lib/supabase/public'
import type { PlayFilters } from '@/features/quiz/play-params'
import type { PlayQuestion } from '@/features/quiz/types'

type QuestionRow = {
  id: number
  question_text: string
  difficulty: string
  quiz_options: { id: number; option_text: string; option_order: number }[]
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Picks random published questions that match the filters.
// The explanation and the correct answer are deliberately NOT selected here.
// Scan bounded pages of eligible IDs first, then fetch only the randomly selected
// questions and their options. Newly published rows past the API limit are eligible too.
export async function getPlayQuestions(filters: PlayFilters): Promise<PlayQuestion[]> {
  const supabase = createPublicClient()

  let categoryId: number | null = null
  if (filters.subject) {
    const { data: category, error: categoryError } = await supabase
      .from('quiz_categories')
      .select('id')
      .eq('type', 'subject')
      .eq('slug', filters.subject)
      .maybeSingle()

    if (categoryError) {
      throw new Error(`Could not load quiz category: ${categoryError.message}`)
    }
    if (!category) return []
    categoryId = category.id
  }

  // Keep the candidate scan lightweight and avoid fetching answer text for every row.
  const candidateIds: number[] = []
  let lastId = 0
  while (true) {
    let request = supabase
      .from('quiz_questions')
      .select('id, quiz_options(id)')
      .eq('is_published', true)
      .is('deleted_at', null)
      .gt('id', lastId)

    if (categoryId !== null) request = request.eq('category_id', categoryId)
    if (filters.era) request = request.eq('era', filters.era)
    if (filters.format) request = request.eq('format', filters.format)
    if (filters.difficulty) request = request.eq('difficulty', filters.difficulty)
    if (filters.country) request = request.contains('country_codes', [filters.country])

    const { data, error } = await request.order('id').limit(500)
    if (error) throw new Error(`Could not load quiz questions: ${error.message}`)
    const batch = (data ?? []) as { id: number; quiz_options: { id: number }[] }[]
    if (batch.length === 0) break

    for (const row of batch) {
      if (row.quiz_options.length === 4) candidateIds.push(row.id)
    }
    lastId = batch[batch.length - 1].id
  }

  const ids = shuffle(candidateIds).slice(0, filters.count)
  if (ids.length === 0) return []
  const { data, error } = await supabase
    .from('quiz_questions')
    .select('id, question_text, difficulty, quiz_options(id, option_text, option_order)')
    .eq('is_published', true)
      .is('deleted_at', null)
    .in('id', ids)

  if (error) throw new Error(`Could not load quiz questions: ${error.message}`)

  const questions = ((data ?? []) as unknown as QuestionRow[])
    // A playable question needs exactly four options.
    .filter((row) => row.quiz_options.length === 4)
    .map((row) => ({
      id: row.id,
      text: row.question_text,
      difficulty: row.difficulty,
      options: shuffle(row.quiz_options).map((option) => ({
        id: option.id,
        text: option.option_text,
      })),
    }))

  return shuffle(questions).slice(0, filters.count)
}
