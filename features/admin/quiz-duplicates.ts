// Review suggestions only: punctuation/spacing variants are grouped first,
// then token overlap identifies likely rewordings without quadratic scans.
export type DuplicateQuestion = {
  id: number
  question_text: string
  is_published: boolean
  created_at: string
  category_id: number | null
  era: string | null
  format: string | null
  difficulty: string
}
export type DuplicatePair = {
  first: DuplicateQuestion
  second: DuplicateQuestion
  type: 'Exact' | 'Normalised' | 'Similar'
  similarity: number
}
export const DUPLICATE_SCAN_LIMIT = 30000
export const DUPLICATE_RESULT_LIMIT = 300
const stopWords = new Set([
  'the',
  'a',
  'an',
  'of',
  'in',
  'on',
  'at',
  'to',
  'was',
  'is',
  'were',
  'which',
  'who',
  'what',
  'when',
  'how',
  'did',
  'has',
  'have',
  'for',
  'and',
  'by',
  'with',
  'from',
  'as',
  'does',
  'had',
  'during',
  'this',
  'that',
])
export function normaliseQuestion(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}
function tokens(text: string) {
  return [...new Set(text.split(' ').filter((word) => word.length > 1 && !stopWords.has(word)))]
}

export function findQuizDuplicates(questions: DuplicateQuestion[], limit = DUPLICATE_RESULT_LIMIT) {
  const exact = new Map<string, DuplicateQuestion>()
  const unique: { row: DuplicateQuestion; words: string[] }[] = []
  const matches: DuplicatePair[] = []
  let truncated = false
  const add = (pair: DuplicatePair) => {
    if (matches.length < limit) matches.push(pair)
    else truncated = true
  }
  for (const row of questions) {
    const norm = normaliseQuestion(row.question_text)
    if (!norm) continue
    const prior = exact.get(norm)
    if (prior) {
      add({
        first: prior,
        second: row,
        type:
          prior.question_text.trim().toLowerCase() === row.question_text.trim().toLowerCase()
            ? 'Exact'
            : 'Normalised',
        similarity: 1,
      })
    } else {
      exact.set(norm, row)
      unique.push({ row, words: tokens(norm) })
    }
  }
  if (matches.length >= limit) return { pairs: matches, truncated: true }
  // Very common words are not useful candidate keys. Limit posting lists and
  // candidate counts so an import of tens of thousands stays bounded.
  const postings = new Map<string, number[]>()
  const common = new Set<string>()
  unique.forEach(({ words }, i) =>
    words.forEach((word) => {
      if (common.has(word)) return
      const list = postings.get(word) ?? []
      if (list.length >= 250) {
        postings.delete(word)
        common.add(word)
      } else {
        list.push(i)
        postings.set(word, list)
      }
    }),
  )
  for (let i = 0; i < unique.length; i++) {
    const { row, words } = unique[i]
    if (words.length < 3) continue
    const candidates = new Map<number, number>()
    for (const word of words)
      for (const j of postings.get(word) ?? []) {
        if (j >= i) break
        candidates.set(j, (candidates.get(j) ?? 0) + 1)
      }
    const shortlist = [...candidates]
      .filter(([, shared]) => shared >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
    for (const [j] of shortlist) {
      const other = unique[j]
      const shared = words.filter((word) => other.words.includes(word)).length
      const similarity = shared / (words.length + other.words.length - shared)
      if (similarity >= 0.67) add({ first: other.row, second: row, type: 'Similar', similarity })
      if (matches.length >= limit) return { pairs: matches, truncated: true }
    }
  }
  return { pairs: matches, truncated }
}
