'use client'

import { useState } from 'react'
import { fixtures, standings, ballsFromOvers, type Match } from '@/features/tournaments/engine'
import type { RoomAction } from '@/features/rooms/auction'
import { field, button, primary, panel, ConfirmAction, Metric } from '@/components/auction/ui'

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
  const [teamText, setTeamText] = useState(
    state.tournamentTeams?.join('\n') || 'Team A\nTeam B\nTeam C\nTeam D',
  )
  const [overs, setOvers] = useState(state.matches?.[0]?.overs ?? 10)
  const matches = state.matches ?? []
  const [view, setView] = useState('Fixtures')
  const teamRows = standings(state.tournamentTeams ?? [], matches)
  const nextFixture = matches.filter(m => m.status === 'scheduled').sort((a,b) => (a.date || '9999').localeCompare(b.date || '9999'))[0]
  // Match form derives from recorded results only. A scheduled game is excluded.
  function recentForm(team: string) {
    return matches.filter(m => m.status !== 'scheduled' && (m.home === team || m.away === team))
      .slice(-5).map(m => {
        if (m.status === 'no-result' || !m.first || !m.second) return 'NR'
        if (m.first.runs === m.second.runs) return 'T'
        const homeWon = m.first.runs > m.second.runs
        return (m.home === team) === homeWon ? 'W' : 'L'
      })
  }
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
    const saved = await act('save', { tournamentTeams: teams, matches: fixtures(teams, overs) })
    if (saved) setView('Fixtures')
    return saved
  }
  return (
    <div className="space-y-4">
      <section aria-label="Tournament Progress" className="tournament-overview space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Teams" value={state.tournamentTeams?.length ?? 0} />
          <Metric label="Fixtures" value={matches.length} />
          <Metric label="Completed" value={matches.filter(m => m.status === 'completed').length} />
          <Metric label="Remaining" value={matches.filter(m => m.status === 'scheduled').length} />
        </div>
        {matches.length > 0 && <progress aria-label="Tournament progress" className="w-full" max={matches.length} value={matches.filter(m => m.status !== 'scheduled').length} />}
      </section>
      {nextFixture && <section className="swiss-side-panel tournament-next"><div><p className="swiss-kicker">Next Fixture</p><h2 className="mt-1 font-bold">{nextFixture.home} vs {nextFixture.away}</h2><p className="mt-1 text-sm text-ink-400">{nextFixture.date ? nextFixture.date.replace('T', ' ') : 'Date to be announced'}{nextFixture.venue ? ' · ' + nextFixture.venue : ''}</p></div></section>}
      <nav className="live-workspace-tabs flex flex-wrap gap-2" aria-label="Tournament Views">
        {['Fixtures', 'Points Table', ...(host ? ['Setup'] : [])].map((label) => (
          <button
            key={label}
            aria-pressed={view === label}
            onClick={() => setView(label)}
            className="quiz-length min-h-11 rounded-xl border px-4 text-sm font-bold"
          >
            {label}
          </button>
        ))}
      </nav>
      {!matches.length && !host && <p>Waiting for the host to publish fixtures.</p>}
      {host && (
        <section hidden={matches.length > 0 && view !== 'Setup'} className={panel + ' space-y-2'}>
          <h2 className="font-bold">Tournament Fixtures</h2>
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
              label="Replace Fixtures"
              className={button}
              title="Replace Fixtures?"
              description="Existing results will be replaced."
              disabled={busy}
              run={generate}
            />
          ) : (
            <button className={primary} disabled={busy} onClick={() => void generate()}>
              Generate Fixtures
            </button>
          )}
        </section>
      )}
      <div
        hidden={view !== 'Points Table'}
        className="overflow-auto rounded-xl border border-navy-700"
      >
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-800">
            <tr>
              {['Team', 'P', 'W', 'L', 'Pts', 'NRR', 'Form'].map((x) => (
                <th key={x} className="p-3">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {teamRows.map((x) => (
              <tr className="border-t border-navy-700" key={x.team}>
                {[x.team, x.played, x.won, x.lost, x.points, x.nrr.toFixed(3)].map((v, i) => (
                  <td key={i} className="p-3">
                    {v}
                  </td>
                ))}
                <td className="p-3"><div className="tournament-form" aria-label={'Recent form for ' + x.team}>
                  {recentForm(x.team).map((value,i) => <span key={i} data-form={value} title={value === 'W' ? 'Won' : value === 'L' ? 'Lost' : value === 'T' ? 'Tied' : 'No Result'}>{value}</span>)}
                  {!recentForm(x.team).length && <span>—</span>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {matches.map((m) => (
        <details hidden={view !== 'Fixtures'} key={m.id} className={panel}>
          <summary className="cursor-pointer font-bold">
            {m.home} vs {m.away} · {m.status} · {m.first?.runs ?? '—'} / {m.second?.runs ?? '—'}
          </summary>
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
                    <input type="checkbox" name={k + 'a'} /> All Out
                  </label>
                </div>
              ))}
              <button className={primary} disabled={busy}>
                Save Result
              </button>
            </form>
          )}
        </details>
      ))}
    </div>
  )
}
