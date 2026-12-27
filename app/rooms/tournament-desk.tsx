'use client'

import { useState } from 'react'
import { fixtures, standings, ballsFromOvers, type Match } from '@/features/tournaments/engine'
import type { RoomAction } from '@/features/rooms/auction'
import { field, button, primary, panel, ConfirmAction } from '@/components/auction/ui'

// Tournament rooms retain their separate role and scoring workflow. The
// multiplayer auction permission system never grants tournament score access.
export default function TournamentDesk({
  state,
  host,
  busy,
  act,
  fail,
}: {
  state: { tournamentTeams?: string[]; matches?: Match[] }
  host: boolean
  busy: boolean
  act: RoomAction
  fail: (s: string) => void
}) {
  const [teamText, setTeamText] = useState('Team A\nTeam B\nTeam C\nTeam D')
  const [overs, setOvers] = useState(10)
  const matches = state.matches ?? []
  async function generate() {
    const teams = teamText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
    if (
      teams.length < 2 ||
      teams.length > 32 ||
      new Set(teams).size !== teams.length ||
      !Number.isInteger(overs) ||
      overs < 1 ||
      overs > 50
    ) {
      fail('Invalid teams or overs')
      return false
    }
    return act('save', { tournamentTeams: teams, matches: fixtures(teams, overs) })
  }
  return (
    <div className="space-y-4">
      {host && (
        <section className={panel + ' space-y-2'}>
          <h2 className="font-bold">Tournament fixtures</h2>
          <textarea
            className={field + ' block w-full'}
            placeholder="Team names, one per line"
            value={teamText}
            onChange={(e) => setTeamText(e.target.value)}
          />
          <label className="flex items-center gap-2">
            Overs
            <input
              aria-label="Overs"
              type="number"
              min={1}
              max={50}
              className={field}
              value={overs}
              onChange={(e) => setOvers(+e.target.value)}
            />
          </label>
          {matches.length ? (
            <ConfirmAction
              label="Replace fixtures"
              className={button}
              title="Replace fixtures?"
              description="Existing results will be replaced."
              disabled={busy}
              run={generate}
            />
          ) : (
            <button className={primary} disabled={busy} onClick={() => void generate()}>
              Generate fixtures
            </button>
          )}
        </section>
      )}
      <div className="overflow-auto rounded-xl border border-navy-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-800">
            <tr>
              {['Team', 'P', 'W', 'L', 'Pts', 'NRR'].map((x) => (
                <th key={x} className="p-3">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standings(state.tournamentTeams ?? [], matches).map((x) => (
              <tr className="border-t border-navy-700" key={x.team}>
                {[x.team, x.played, x.won, x.lost, x.points, x.nrr.toFixed(3)].map((v, i) => (
                  <td key={i} className="p-3">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {matches.map((m) => (
        <section key={m.id} className={panel}>
          <h3 className="font-bold">
            {m.home} vs {m.away}
          </h3>
          <p className="text-sm text-ink-400">
            {m.date} {m.venue} · {m.status}
          </p>
          <p>
            {m.first?.runs ?? '—'} / {m.second?.runs ?? '—'}
          </p>
          {host && (
            <form
              className="mt-2 flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                try {
                  const read = (k: string) => {
                    const runs = Number(f.get(k + 'r')),
                      balls = ballsFromOvers(String(f.get(k + 'o')))
                    if (!Number.isInteger(runs) || runs < 0 || balls < 1 || balls > m.overs * 6)
                      throw Error('Invalid score')
                    return { runs, balls, allOut: f.get(k + 'a') === 'on' }
                  }
                  void act('save', {
                    ...state,
                    matches: matches.map((x) =>
                      x.id === m.id
                        ? {
                            ...x,
                            date: String(f.get('date')),
                            venue: String(f.get('venue')),
                            first: read('h'),
                            second: read('a'),
                            status: 'completed',
                          }
                        : x,
                    ),
                  })
                } catch (err) {
                  fail(String(err))
                }
              }}
            >
              <input name="date" type="datetime-local" className={field} defaultValue={m.date} />
              <input name="venue" placeholder="Venue" className={field} defaultValue={m.venue} />
              {['h', 'a'].map((k) => (
                <div key={k} className="flex flex-wrap gap-2">
                  <input
                    required
                    name={k + 'r'}
                    type="number"
                    min={0}
                    placeholder={k === 'h' ? 'Home runs' : 'Away runs'}
                    className={field}
                  />
                  <input required name={k + 'o'} placeholder="Overs" className={field} />
                  <label>
                    <input type="checkbox" name={k + 'a'} /> All out
                  </label>
                </div>
              ))}
              <button className={primary} disabled={busy}>
                Save result
              </button>
            </form>
          )}
        </section>
      ))}
    </div>
  )
}
