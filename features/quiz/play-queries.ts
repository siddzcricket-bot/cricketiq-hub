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
// Note: this loads every matching question, then picks randomly. That is fine for a few
// hundred questions; if the bank grows into the thousands, pick ids in the database instead.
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

  let request = supabase
    .from('quiz_questions')
    .select('id, question_text, difficulty, quiz_options(id, option_text, option_order)')
    .eq('is_published', true)

  if (categoryId !== null) request = request.eq('category_id', categoryId)
  if (filters.era) request = request.eq('era', filters.era)
  if (filters.format) request = request.eq('format', filters.format)
  if (filters.difficulty) request = request.eq('difficulty', filters.difficulty)

  const { data, error } = await request

  if (error) {
    throw new Error(`Could not load quiz questions: ${error.message}`)
  }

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