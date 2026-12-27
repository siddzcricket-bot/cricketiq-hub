// The game groups independently published clues by player identity. Different
// difficulties are kept on the clue; they never become public playing-role filters.
export type Clue = { id: number; hint: string; difficulty: string; explanation: string }
export type GuessPlayer = {
  key: string
  name: string
  country: string
  era: string
  role: string
  hints: Clue[]
}
export type GuessRow = {
  id: number
  player_name: string
  country: string
  era: string
  role: string
  difficulty: string
  hint: string
  explanation: string
}
const normal = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

export function groupGuessRows(rows: GuessRow[]): GuessPlayer[] {
  const groups = new Map<string, GuessPlayer>()
  for (const r of rows) {
    const key = JSON.stringify([normal(r.player_name), normal(r.country), normal(r.era)])
    let group = groups.get(key)
    if (!group) {
      group = { key, name: r.player_name, country: r.country, era: r.era, role: r.role, hints: [] }
      groups.set(key, group)
    }
    if (!group.hints.some((h) => normal(h.hint) === normal(r.hint)))
      group.hints.push({
        id: r.id,
        hint: r.hint,
        difficulty: r.difficulty,
        explanation: r.explanation,
      })
  }
  return [...groups.values()]
}
export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export type GuessQuestion = { player: GuessPlayer; options: string[]; hints: Clue[] }
export function makeRound(
  eligible: GuessPlayer[],
  bank: GuessPlayer[],
  length: number,
  difficulty: string,
): GuessQuestion[] {
  const usable = eligible.filter(
    (p) => p.hints.length >= 3 && p.hints.some((h) => !difficulty || h.difficulty === difficulty),
  )
  const names = [...new Set(bank.map((p) => p.name))]
  if (names.length < 4) return []
  const used = new Set<string>(),
    round: GuessQuestion[] = []
  // Bounded random sampling, instead of enumerating O(n^3) combinations for a
  // player with hundreds of clues. A chosen first clue determines the level.
  for (let pass = 0; pass < Math.max(10, length * 4) && round.length < length; pass++) {
    for (const p of shuffle(usable)) {
      const first = shuffle(p.hints.filter((h) => !difficulty || h.difficulty === difficulty))[0]
      if (!first) continue
      const clues = [first, ...shuffle(p.hints.filter((h) => h.id !== first.id)).slice(0, 2)]
      if (clues.length < 3) continue
      const combination = JSON.stringify([
        p.name.toLowerCase(),
        p.country.toLowerCase(),
        ...clues.map((h) => h.id).sort((a, b) => a - b),
      ])
      if (used.has(combination)) continue
      used.add(combination)
      const similar = shuffle(
        bank
          .filter((x) => x.name !== p.name && x.country === p.country && x.role === p.role)
          .map((x) => x.name),
      )
      const options = [
        ...new Set([...similar, ...shuffle(names.filter((n) => n !== p.name))]),
      ].slice(0, 3)
      if (options.length !== 3) continue
      round.push({ player: p, hints: clues, options: shuffle([p.name, ...options]) })
      if (round.length === length) break
    }
  }
  return round
}
