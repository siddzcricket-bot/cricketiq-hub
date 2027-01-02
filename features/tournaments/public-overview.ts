import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import { standings, type Innings, type Match } from './engine'

export type TournamentOverview = {
  id: string
  name: string
  results: { home: string; away: string; homeRuns: number | null; awayRuns: number | null; status: string }[]
  fixtures: { id: string; home: string; away: string; date: string; venue: string }[]
  table: { team: string; played: number; points: number; nrr: number }[]
}

function isInnings(value: unknown): value is Innings {
  if (!value || typeof value !== 'object') return false
  const x = value as Innings
  return Number.isInteger(x.runs) && x.runs >= 0 && Number.isInteger(x.balls) && x.balls >= 0 && typeof x.allOut === 'boolean'
}

function isMatch(value: unknown): value is Match {
  if (!value || typeof value !== 'object') return false
  const m = value as Match
  return typeof m.id === 'string' && typeof m.home === 'string' && typeof m.away === 'string' &&
    typeof m.date === 'string' && typeof m.venue === 'string' &&
    Number.isInteger(m.overs) && m.overs > 0 &&
    ['scheduled', 'completed', 'no-result'].includes(m.status) &&
    (m.first === undefined || isInnings(m.first)) && (m.second === undefined || isInnings(m.second))
}

// Existing anonymous RLS plus explicit public-only and tournament-only filters.
// Never include host IDs, invite codes, private rooms or raw state in the page.
export const getPublicTournamentOverview = cache(async (): Promise<TournamentOverview | null> => {
  const { data, error } = await createPublicClient()
    .from('cricket_rooms')
    .select('id,name,state')
    .eq('kind', 'tournament')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .limit(4)
  if (error) return null
  for (const room of data ?? []) {
    const state = room.state
    if (!state || !Array.isArray(state.matches) || !Array.isArray(state.tournamentTeams)) continue
    const teams = [...new Set<string>(state.tournamentTeams.slice(0, 32).filter((v: unknown): v is string => typeof v === 'string'))].slice(0, 32)
    const matches: Match[] = state.matches.slice(0, 496).filter(isMatch)
    if (!matches.length || teams.length < 2) continue
    const results = matches.filter(m => m.status !== 'scheduled').slice(-4).reverse().map(m => ({
      home: m.home, away: m.away, homeRuns: m.first?.runs ?? null, awayRuns: m.second?.runs ?? null, status: m.status,
    }))
    const fixtures = matches.filter(m => m.status === 'scheduled').sort((a,b) =>
      (a.date || '9999').localeCompare(b.date || '9999')).slice(0, 3).map(({id,home,away,date,venue}) => ({id,home,away,date,venue}))
    const table = standings(teams, matches).slice(0, 5).map(({team,played,points,nrr}) => ({team,played,points,nrr}))
    return { id: room.id, name: room.name, results, fixtures, table }
  }
  return null
})
