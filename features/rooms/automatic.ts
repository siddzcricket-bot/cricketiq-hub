import { type AuctionState, squadOf } from './auction.ts'
export const IPL_TEAMS = [
  'CSK',
  'DC',
  'GT',
  'KKR',
  'LSG',
  'MI',
  'PBKS',
  'RR',
  'RCB',
  'SRH',
] as const
export type AutoState = AuctionState & { strategies?: Record<string, string> }
export type AutoGame = {
  id: string
  code: string
  mode: 'solo' | 'multi'
  difficulty: string
  duration: number
  stage: 'lobby' | 'live' | 'completed'
  version: number
  host: boolean
  team: string
  watchlist: string[]
  members: { team: string; name: string }[]
  state: AutoState
  serverTime: string
}
export type AutoSummary = {
  id: string
  code: string
  mode: string
  stage: string
  team: string
  updated_at: string
}
// Assessment is explicitly a game heuristic, not a scouting or performance
// prediction. Retained players without a verified role are not misclassified.
export function assessTeams(state: AutoState) {
  return Object.entries(state.teams ?? {})
    .map(([team, v]) => {
      const squad = squadOf(state, team),
        roles = new Set(squad.map((p) => p.role).filter(Boolean)),
        overseas = squad.filter((p) => p.overseas).length,
        known = squad.filter((p) => p.role).length
      const completeness = Math.min(1, squad.length / 18),
        balance = roles.size / 4,
        budget = Math.min(
          1,
          v.purse /
            Math.max(
              1,
              v.startingPurse ??
                v.purse +
                  (state.sold ?? [])
                    .filter((p) => p.team === team)
                    .reduce((a, p) => a + (p.price ?? 0), 0),
            ),
        )
      return {
        team,
        squad: squad.length,
        overseas,
        known,
        remaining: v.purse,
        score: Math.round(60 * completeness + 30 * balance + 10 * budget),
      }
    })
    .sort((a, b) => b.score - a.score || b.squad - a.squad || b.remaining - a.remaining)
}
