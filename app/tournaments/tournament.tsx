'use client'
import { useConfirmation } from '@/components/use-confirmation'
import { useState } from 'react'
import {
  fixtures,
  standings,
  ballsFromOvers,
  oversFromBalls,
  type Match,
} from '@/features/tournaments/engine'

// Local tournament data contract; this mode is independent of shared rooms.
type Data = {
  name: string
  teams: string[]
  matches: Match[]
  win: number
  tie: number
  nr: number
}
const initial: Data = {
  name: 'Local Cricket League',
  teams: [],
  matches: [],
  win: 2,
  tie: 1,
  nr: 1,
}
const field =
  'auction-field min-h-11 max-w-full rounded-xl border border-navy-700 bg-navy-800 px-3 py-2'

// Manage fixtures, results and browser-local persistence for a single device.
export default function Tournament() {
  const { ask, confirmation } = useConfirmation()

  const [data, setData] = useState<Data>(initial)
  const [names, setNames] = useState('')
  const [quota, setQuota] = useState(10)
  const [tab, setTab] = useState('setup')
  const [notice, setNotice] = useState('')
  function save(d: Data) {
    setData(d)
    try {
      localStorage.setItem('cricketiq-tournament', JSON.stringify(d))
    } catch {
      setNotice('This browser couldn’t save your tournament. Export a backup before leaving.')
    }
  }
  function patch(id: string, p: Partial<Match>) {
    save({ ...data, matches: data.matches.map((m) => (m.id === id ? { ...m, ...p } : m)) })
  }
  function exportData() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    a.download = 'cricketiq-tournament.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <div className="space-y-6">
      {confirmation}

      <div>
        <h2 className="text-xl font-bold">Local League</h2>
        <p className="mt-1 text-sm text-ink-400">
          Saved on this device. Export a backup to keep a copy.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          className={field}
          onClick={() => {
            try {
              const raw = localStorage.getItem('cricketiq-tournament')
              if (raw) {
                const saved = JSON.parse(raw) as Data
                setData(saved)
                setNames(saved.teams.join('\n'))
                setQuota(saved.matches[0]?.overs ?? 10)
                setTab(saved.matches.length ? 'fixtures' : 'setup')
                setNotice('Saved tournament loaded.')
              } else setNotice('No tournament has been saved in this browser.')
            } catch {
              setNotice('Unable to load saved tournament')
            }
          }}
        >
          Load Saved Tournament
        </button>
        <button className={field} onClick={exportData}>
          Export Backup
        </button>
      </div>
      <nav aria-label="Local League" className="flex flex-wrap gap-2">
        {[
          ['setup', 'Setup'],
          ['fixtures', 'Fixtures'],
          ['standings', 'Points Table'],
        ].map(([key, label]) => (
          <button
            key={key}
            className="quiz-length rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50"
            aria-pressed={tab === key}
            disabled={key !== 'setup' && !data.matches.length}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      <section
        hidden={tab !== 'setup'}
        className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-5"
      >
        <h2 className="text-xl font-bold">Tournament Setup</h2>
        <input
          aria-label="Tournament Name"
          className={field}
          value={data.name}
          onChange={(e) => save({ ...data, name: e.target.value })}
        />
        <textarea
          className={'block w-full ' + field}
          placeholder="One team per line"
          value={names}
          onChange={(e) => setNames(e.target.value)}
        />
        <label>
          Overs per Innings{' '}
          <input
            type="number"
            min="1"
            max="50"
            className={field}
            value={quota}
            onChange={(e) => setQuota(Number(e.target.value))}
          />
        </label>
        <button
          className="premium-cta"
          onClick={async () => {
            const teams = names
              .split('\n')
              .map((x) => x.trim())
              .filter(Boolean)
            if (
              teams.length < 2 ||
              teams.length > 32 ||
              new Set(teams.map((x) => x.toLowerCase())).size !== teams.length ||
              !Number.isInteger(quota) ||
              quota < 1 ||
              quota > 50
            ) {
              setNotice('Enter 2–32 unique teams and 1–50 overs')
              return
            }
            if (
              data.matches.length &&
              !(await ask(
                'Replace the fixture list?',
                'Generating a new schedule removes existing fixtures and scores. Export a backup first if you need to keep them.',
                'Replace fixtures',
              ))
            )
              return
            save({ ...data, teams, matches: fixtures(teams, quota) })
            setTab('fixtures')
            setNotice('Fixtures generated')
          }}
        >
          Generate Round Robin
        </button>
        <div className="flex flex-wrap gap-3">
          {(['win', 'tie', 'nr'] as const).map((k) => (
            <label key={k}>
              {k === 'nr' ? 'No result' : k} Points{' '}
              <input
                type="number"
                min="0"
                className={field + ' w-20'}
                value={data[k]}
                onChange={(e) => save({ ...data, [k]: Math.max(0, Number(e.target.value)) })}
              />
            </label>
          ))}
        </div>
      </section>
      {notice && <p role="status">{notice}</p>}
      <section
        hidden={tab !== 'standings'}
        className="overflow-x-auto rounded-xl border border-navy-700 bg-navy-900 p-4"
      >
        <h2 className="text-xl font-bold">{data.name} · Points Table</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {['Team', 'P', 'W', 'L', 'T', 'NR', 'Pts', 'NRR'].map((x) => (
                <th className="p-2" key={x}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standings(data.teams, data.matches, data.win, data.tie, data.nr).map((x) => (
              <tr key={x.team} className="border-t border-navy-700">
                {[
                  x.team,
                  x.played,
                  x.won,
                  x.lost,
                  x.tied,
                  x.noResult,
                  x.points,
                  x.nrr.toFixed(3),
                ].map((v, i) => (
                  <td className="p-2" key={i}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section hidden={tab !== 'fixtures'} className="space-y-3">
        <h2 className="text-xl font-bold">Fixtures & Innings Scorecards</h2>
        {data.matches.map((m) => (
          <details key={m.id} className="rounded-xl border border-navy-700 bg-navy-900 p-4">
            <summary className="cursor-pointer font-bold">
              {m.home} vs {m.away}{' '}
              <span className="text-sm text-orange-400">
                {m.id} · {m.overs} overs · {m.status}
              </span>
            </summary>
            <div className="flex flex-wrap gap-2">
              <input
                aria-label="Match Date and Time"
                type="datetime-local"
                className={field}
                value={m.date}
                onChange={(e) => patch(m.id, { date: e.target.value })}
              />
              <input
                aria-label="Venue"
                placeholder="Venue"
                className={field}
                value={m.venue}
                onChange={(e) => patch(m.id, { venue: e.target.value })}
              />
            </div>
            <form
              key={JSON.stringify([m.first, m.second, m.status])}
              className="mt-3 space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                try {
                  const read = (k: string) => {
                    const runs = Number(f.get(k + 'runs')),
                      balls = ballsFromOvers(String(f.get(k + 'overs')))
                    if (!Number.isInteger(runs) || runs < 0 || balls < 1 || balls > m.overs * 6)
                      throw new Error('Invalid innings score')
                    return { runs, balls, allOut: f.get(k + 'out') === 'on' }
                  }
                  const first = read('a'),
                    second = read('b')
                  patch(m.id, { first, second, status: 'completed' })
                  setNotice('Result saved')
                } catch (err) {
                  setNotice(
                    err instanceof Error
                      ? err.message
                      : 'Check the innings scores and overs before saving.',
                  )
                }
              }}
            >
              {[
                ['a', m.home, m.first],
                ['b', m.away, m.second],
              ].map(([k, t, s]) => {
                const score = s as Match['first']
                return (
                  <div key={String(k)} className="flex flex-wrap items-center gap-2">
                    <strong>{String(t)}</strong>
                    <input
                      aria-label="Runs"
                      name={k + 'runs'}
                      type="number"
                      min="0"
                      required
                      placeholder="Runs"
                      className={field + ' w-24'}
                      defaultValue={score?.runs}
                    />
                    <input
                      aria-label="Overs"
                      name={k + 'overs'}
                      required
                      placeholder="Overs e.g. 9.3"
                      className={field + ' w-36'}
                      defaultValue={score ? oversFromBalls(score.balls) : ''}
                    />
                    <label>
                      <input type="checkbox" name={k + 'out'} defaultChecked={score?.allOut} /> All
                      Out
                    </label>
                  </div>
                )
              })}
              <div className="flex flex-wrap gap-2">
                <button className="rounded bg-blue-500 p-2 text-white">Save Result</button>
                <button
                  type="button"
                  className={field}
                  onClick={() => patch(m.id, { status: 'no-result' })}
                >
                  No Result
                </button>
                <button
                  type="button"
                  className={field}
                  onClick={() => patch(m.id, { status: 'scheduled' })}
                >
                  Reset Status
                </button>
              </div>
            </form>
          </details>
        ))}
      </section>
    </div>
  )
}
