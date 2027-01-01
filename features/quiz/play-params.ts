import { DIFFICULTIES, ERAS, FORMATS, type QuizMode } from '@/features/quiz/filters'
import { isQuizCountry } from './countries'

export type RawPlayParams = Record<string, string | string[] | undefined>

export type PlayFilters = {
  country?: string
  mode?: QuizMode
  era?: string
  format?: string
  subject?: string
  difficulty?: string
  count: number
}

function read(value: string | string[] | undefined): string | undefined {
  const text = Array.isArray(value) ? value[0] : value
  return text ? text : undefined
}

// Returns clean filters, or null if the link contains a value we don't recognise.
export function parsePlayParams(raw: RawPlayParams): PlayFilters | null {
  const country = read(raw.country)
  const mode = read(raw.mode)
  if (country && !isQuizCountry(country)) return null
  if (mode && !['standard', 'practice', 'speed', 'survival'].includes(mode)) return null
  const era = read(raw.era)
  const format = read(raw.format)
  const subject = read(raw.subject)
  const difficulty = read(raw.difficulty)

  if (era !== undefined && !(ERAS as readonly string[]).includes(era)) return null
  if (format !== undefined && !FORMATS.some((item) => item.value === format)) return null
  if (difficulty !== undefined && !DIFFICULTIES.some((item) => item.value === difficulty))
    return null
  if (subject !== undefined && !/^[a-z0-9-]{1,60}$/.test(subject)) return null

  const parsedCount = Number.parseInt(read(raw.count) ?? '10', 10)
  const count = Number.isFinite(parsedCount) ? Math.min(20, Math.max(1, parsedCount)) : 10

  return { era, format, subject, difficulty, count, country, mode: mode as QuizMode | undefined }
}
