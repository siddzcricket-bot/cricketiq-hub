export const ERAS = ['1970s', '1980s', '1990s', '2000s', '2010s', '2020s'] as const

export const FORMATS = [
  { value: 'test', label: 'Test Cricket' },
  { value: 'odi', label: 'ODI Cricket' },
  { value: 't20i', label: 'T20 International' },
  { value: 't20_league', label: 'T20 Leagues' },
] as const

export const DIFFICULTIES = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
  { value: 'legend', label: 'Legend' },
] as const

export type QuizMode = 'standard' | 'practice' | 'speed' | 'survival'

export type QuizFilters = {
  country?: string
  mode?: QuizMode
  era?: string
  format?: string
  subject?: string
  difficulty?: string
}

// Identical filter combinations may represent several published questions.
export type QuizRow = {
  era: string | null
  format: string | null
  difficulty: string
  subject: string | null
  count: number
  countries?: string[]
}

// How many questions match the given filters (no filter = all questions).
export function countQuestions(rows: QuizRow[], filters: QuizFilters): number {
  let total = 0
  for (const row of rows) {
    if (
      (!filters.era || row.era === filters.era) &&
      (!filters.format || row.format === filters.format) &&
      (!filters.subject || row.subject === filters.subject) &&
      (!filters.difficulty || row.difficulty === filters.difficulty) &&
      (!filters.country || row.countries?.includes(filters.country))
    )
      total += row.count
  }
  return total
}

// Link to the game page for a set of filters (the game page is built in Step 5.4).
export function quizHref(filters: QuizFilters = {}, count = 10): string {
  const params = new URLSearchParams()

  if (filters.era) params.set('era', filters.era)
  if (filters.format) params.set('format', filters.format)
  if (filters.subject) params.set('subject', filters.subject)
  if (filters.difficulty) params.set('difficulty', filters.difficulty)
  if (filters.country) params.set('country', filters.country)
  if (filters.mode && filters.mode !== 'standard') params.set('mode', filters.mode)
  params.set('count', String(count))

  return `/quiz/play?${params.toString()}`
}

// The public selector needs availability only, not the size of the question bank.
export type QuizAvailability = Omit<QuizRow, 'count'>

export function hasAvailableQuiz(rows: QuizAvailability[], filters: QuizFilters): boolean {
  return rows.some((row) =>
    (!filters.era || row.era === filters.era) &&
    (!filters.format || row.format === filters.format) &&
    (!filters.subject || row.subject === filters.subject) &&
    (!filters.difficulty || row.difficulty === filters.difficulty) &&
      (!filters.country || row.countries?.includes(filters.country))
  )
}
