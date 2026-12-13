import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { QuizRow } from '@/features/quiz/filters'

type QuestionRow = {
  era: string | null
  format: string | null
  difficulty: string
  quiz_categories: { slug: string } | null
}

// Published questions (only the fields needed for counting) and the subject list.
// Supabase returns up to 1,000 rows per request. When the question bank grows past that,
// replace this with a database view that counts per category.
export const getQuizOverview = cache(async () => {
  const supabase = createPublicClient()

  const [questionsResult, subjectsResult] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('era, format, difficulty, quiz_categories(slug)')
      .eq('is_published', true),
    supabase
      .from('quiz_categories')
      .select('name, slug')
      .eq('type', 'subject')
      .eq('is_active', true)
      .order('name'),
  ])

  if (questionsResult.error) {
    throw new Error(`Could not load quiz questions: ${questionsResult.error.message}`)
  }
  if (subjectsResult.error) {
    throw new Error(`Could not load quiz subjects: ${subjectsResult.error.message}`)
  }

  const rows: QuizRow[] = ((questionsResult.data ?? []) as unknown as QuestionRow[]).map(
    (question) => ({
      era: question.era,
      format: question.format,
      difficulty: question.difficulty,
      subject: question.quiz_categories?.slug ?? null,
    })
  )

  return {
    rows,
    subjects: (subjectsResult.data ?? []) as { name: string; slug: string }[],
  }
})