'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import {
  type AuctionState,
  formatMoney,
  squadOf,
  maxBid,
  overseasModeOf,
  downloadCsv,
  clockText,
} from '@/features/rooms/auction'
import { panel, button, Metric, TeamMark } from './ui'

export function TeamsOverview({
  state,
  selected,
  onSelect,
}: {
  state: AuctionState
  selected: string
  onSelect: (team: string) => void
}) {
  const unit = state.unit ?? 'lakhs',
    teams = state.teams ?? {},
    overseas = overseasModeOf(state)
  const team = teams[selected] ? selected : (Object.keys(teams)[0] ?? '')
  const info = teams[team],
    bought = (state.sold ?? []).filter((p) => p.team === team),
    squad = squadOf(state, team)
  return (
    <section className={panel + ' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">All Team Squads</h2>
        <button
          className={button}
          onClick={() =>
            downloadCsv('auction-all-squads.csv', [
              ['Team', 'Player', 'Role', 'Status', 'Price (' + unit + ')', 'Remaining purse'],
              ...Object.keys(teams).flatMap((t) =>
                squadOf(state, t).map((p) => [
                  t,
                  p.name,
                  p.role,
                  p.team ? 'Purchased' : 'Retained',
                  p.price,
                  teams[t].purse,
                ]),
              ),
            ])
          }
        >
          <Download size={15} /> Export All Squads
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.keys(teams).map((t) => (
          <button
            className={
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ' +
              (t === team ? 'border-blue-500 bg-blue-500/10' : 'border-navy-700')
            }
            key={t}
            onClick={() => onSelect(t)}
          >
            <TeamMark name={t} color={teams[t].color} logo={teams[t].logo_url} />
            {t}
          </button>
        ))}
      </div>
      {info && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric
              label="Remaining Budget"
              value={formatMoney(info.purse, unit)}
              color="text-status-success"
            />
            <Metric label="Squad Size" value={squad.length + '/' + (state.maxSquad ?? 25)} />
            <Metric label="Eligible Max Bid" value={formatMoney(maxBid(state, team), unit)} />
            <Metric
              label="New Purchase Spend"
              value={formatMoney(
                bought.reduce((sum, p) => sum + (p.price ?? 0), 0),
                unit,
              )}
            />
          </div>
          {overseas !== 'disabled' && (
            <p className="text-sm text-ink-400">
              Overseas: {squad.filter((p) => p.overseas).length}
              {overseas === 'limited' ? ' / ' + state.maxOverseas : ''}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { title: 'Retained players', list: info.retained ?? [] },
              { title: 'Newly purchased players', list: bought },
            ].map(({ title, list }) => (
              <div key={title} className="rounded-xl border border-navy-700 bg-navy-950 p-4">
                <h3 className="mb-2 font-bold">
                  {title} ({list.length})
                </h3>
                {list.map((p) => (
                  <div
                    key={p.name}
                    className="flex justify-between gap-3 border-b border-navy-700 py-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-xs text-ink-400">
                        {p.role}
                        {overseas !== 'disabled' && p.overseas ? ' · Overseas' : ''}
                      </p>
                    </div>
                    <span className="font-medium whitespace-nowrap">
                      {formatMoney(p.price ?? 0, unit)}
                    </span>
                  </div>
                ))}
                {!list.length && <p className="py-5 text-sm text-ink-400">No players</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export function AuctionHistory({ state }: { state: AuctionState }) {
  const [tab, setTab] = useState('Bids')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const unit = state.unit ?? 'lakhs'
  const bids = (state.history ?? [])
    .filter(
      (b) =>
        !search ||
        [b.player, b.team, b.actor].some((x) => x?.toLowerCase().includes(search.toLowerCase())),
    )
    .slice()
    .reverse()
  const events = (state.activity ?? [])
    .filter(
      (a) =>
        !search ||
        [a.action, a.actor, JSON.stringify(a.details)].some((x) =>
          x.toLowerCase().includes(search.toLowerCase()),
        ),
    )
    .slice()
    .reverse()
  const count = tab === 'Bids' ? bids.length : events.length,
    pages = Math.max(1, Math.ceil(count / 30)),
    current = Math.min(page, pages)
  return (
    <section className={panel + ' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Auction History and Audit</h2>
        <div className="flex flex-wrap gap-2">
          <button
            className={button}
            onClick={() =>
              downloadCsv('auction-bids.csv', [
                ['Player', 'Team', 'Bid (' + unit + ')', 'At', 'Actor'],
                ...bids.map((b) => [b.player, b.team, b.amount, b.at, b.actor]),
              ])
            }
          >
            <Download size={15} /> Bid History
          </button>
          <button
            className={button}
            onClick={() =>
              downloadCsv('auction-activity.csv', [
                ['Action', 'Actor', 'At', 'Details'],
                ...events.map((a) => [a.action, a.actor, a.at, JSON.stringify(a.details)]),
              ])
            }
          >
            <Download size={15} /> Activity
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {['Bids', 'Activity'].map((t) => (
          <button
            key={t}
            className="auction-tab"
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t)
              setPage(1)
            }}
          >
            {t}
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="auction-field grow"
          placeholder="Search history"
        />
      </div>
      <div className="overflow-auto rounded-xl border border-navy-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-800 text-xs text-ink-400">
            <tr>
              {(tab === 'Bids'
                ? ['Player', 'Team', 'Bid', 'By', 'Time (IST)']
                : ['Action', 'By', 'Time (IST)', 'Details']
              ).map((h) => (
                <th key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tab === 'Bids'
              ? bids.slice((current - 1) * 30, current * 30).map((b, i) => (
                  <tr key={i} className="border-t border-navy-700">
                    <td className="p-3 font-medium">{b.player}</td>
                    <td className="p-3">{b.team}</td>
                    <td className="p-3 whitespace-nowrap">{formatMoney(b.amount, unit)}</td>
                    <td className="p-3">{b.actor ?? '—'}</td>
                    <td className="p-3 whitespace-nowrap">{clockText(b.at)}</td>
                  </tr>
                ))
              : events.slice((current - 1) * 30, current * 30).map((a, i) => (
                  <tr key={i} className="border-t border-navy-700">
                    <td className="p-3 font-semibold capitalize">
                      {a.action.replaceAll('_', ' ')}
                    </td>
                    <td className="p-3">{a.actor}</td>
                    <td className="p-3 whitespace-nowrap">{clockText(a.at)}</td>
                    <td className="p-3">
                      <details>
                        <summary className="text-blue-400">View Details</summary>
                        <pre className="max-w-sm whitespace-pre-wrap break-all text-xs text-ink-400">
                          {JSON.stringify(a.details, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
        {!count && <p className="p-6 text-center text-ink-400">No events found.</p>}
      </div>
      <div className="flex justify-between">
        <button className={button} disabled={current <= 1} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        <p className="self-center text-sm text-ink-400">
          {current} / {pages}
        </p>
        <button className={button} disabled={current >= pages} onClick={() => setPage(current + 1)}>
          Next
        </button>
      </div>
      <p className="text-xs text-ink-400">
        Bid history is append-only. Corrections are recorded separately in Activity.
      </p>
    </section>
  )
}
