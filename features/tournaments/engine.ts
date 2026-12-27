export type Innings = { runs: number; balls: number; allOut: boolean }
export type Match = {
  id: string
  home: string
  away: string
  date: string
  venue: string
  overs: number
  status: 'scheduled' | 'completed' | 'no-result'
  first?: Innings
  second?: Innings
}

// Convert cricket over notation to a legal-ball count.
export function ballsFromOvers(value: string) {
  if (!/^\d+(\.[0-5])?$/.test(value)) throw new Error('Enter cricket overs, e.g. 12.3')
  const [o, b = '0'] = value.split('.')
  return Number(o) * 6 + Number(b)
}
export function oversFromBalls(b: number) {
  return Math.floor(b / 6) + '.' + (b % 6)
}

// Generate round-robin pairings using the rotating-team method.
export function fixtures(teams: string[], overs: number): Match[] {
  const a = [...teams]
  if (a.length % 2) a.push('')
  const result: Match[] = []
  for (let r = 0; r < a.length - 1; r++) {
    for (let i = 0; i < a.length / 2; i++) {
      const home = a[i],
        away = a[a.length - 1 - i]
      if (home && away)
        result.push({
          id: 'R' + (r + 1) + 'M' + (i + 1),
          home,
          away,
          date: '',
          venue: '',
          overs,
          status: 'scheduled',
        })
    }
    a.splice(1, 0, a.pop()!)
  }
  return result
}

// Aggregate completed matches and calculate points and net run rate.
export function standings(teams: string[], matches: Match[], win = 2, tie = 1, nr = 1) {
  const rows = teams.map((team) => ({
    team,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    noResult: 0,
    points: 0,
    runsFor: 0,
    runsAgainst: 0,
    ballsFor: 0,
    ballsAgainst: 0,
    nrr: 0,
  }))
  // Index team rows for constant-time updates as each match is processed.
  const byTeam = new Map<string, (typeof rows)[number]>()
  for (const row of rows) {
    if (!byTeam.has(row.team)) byTeam.set(row.team, row)
  }
  for (const m of matches) {
    if (m.status === 'scheduled') continue
    const a = byTeam.get(m.home),
      b = byTeam.get(m.away)
    if (!a || !b) continue
    if (m.status === 'no-result') {
      for (const x of [a, b]) {
        x.played++
        x.noResult++
        x.points += nr
      }
      continue
    }
    if (!m.first || !m.second) continue
    const f = m.first,
      s = m.second
    // All-out innings consume the full quota for NRR, as in the existing rules.
    const fb = f.allOut ? m.overs * 6 : f.balls,
      sb = s.allOut ? m.overs * 6 : s.balls
    if (!fb || !sb) continue
    for (const [x, y, z, yb, zb] of [
      [a, f, s, fb, sb],
      [b, s, f, sb, fb],
    ] as const) {
      x.played++
      x.runsFor += y.runs
      x.runsAgainst += z.runs
      x.ballsFor += yb
      x.ballsAgainst += zb
      if (y.runs > z.runs) {
        x.won++
        x.points += win
      } else if (y.runs < z.runs) x.lost++
      else {
        x.tied++
        x.points += tie
      }
    }
  }
  for (const x of rows)
    x.nrr =
      x.ballsFor && x.ballsAgainst
        ? (6 * x.runsFor) / x.ballsFor - (6 * x.runsAgainst) / x.ballsAgainst
        : 0
  return rows.sort((a, b) => b.points - a.points || b.nrr - a.nrr || a.team.localeCompare(b.team))
}
