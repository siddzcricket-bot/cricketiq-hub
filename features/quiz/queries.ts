import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import type { QuizRow } from '@/features/quiz/filters'

type QuestionRow = {
  id: number
  country_codes: string[] | null
  era: string | null
  format: string | null
  difficulty: string
  quiz_categories: { slug: string } | null
}

// Read the entire published bank in bounded, deterministic batches. Bulk import and
// publication can grow it beyond Supabase's default 1,000-row response limit.
export const getQuizOverview = cache(async () => {
  const supabase = createPublicClient()

  const [questions, subjectsResult] = await Promise.all([
    (async () => {
      const grouped = new Map<string, QuizRow>()
      let lastId = 0
      while (true) {
        const { data, error } = await supabase
          .from('quiz_questions')
          .select('id, era, format, difficulty, country_codes, quiz_categories(slug)')
          .eq('is_published', true)
          .is('deleted_at', null)
          .gt('id', lastId)
          .order('id')
          .limit(500)

        if (error) throw new Error(`Could not load quiz questions: ${error.message}`)
        const batch = (data ?? []) as unknown as QuestionRow[]
        if (batch.length === 0) break
        // Keep a single count for each combination instead of every question.
        for (const question of batch) {
          const row = {
            era: question.era,
            format: question.format,
            difficulty: question.difficulty,
            subject: question.quiz_categories?.slug ?? null,
            countries: question.country_codes ?? [],
          }
          const key = JSON.stringify([row.era, row.format, row.difficulty, row.subject, row.countries])
          const previous = grouped.get(key)
          if (previous) previous.count++
          else grouped.set(key, { ...row, count: 1 })
        }
        lastId = batch[batch.length - 1].id
      }
      return [...grouped.values()]
    })(),
    supabase
      .from('quiz_categories')
      .select('name, slug')
      .eq('type', 'subject')
      .eq('is_active', true)
      .order('name'),
  ])

  if (subjectsResult.error) {
    throw new Error(`Could not load quiz subjects: ${subjectsResult.error.message}`)
  }

  return {
    rows: questions,
    subjects: (subjectsResult.data ?? []) as { name: string; slug: string }[],
  }
})
