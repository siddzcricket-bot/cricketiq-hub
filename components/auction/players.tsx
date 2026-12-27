'use client'

import { useState } from 'react'
import { Download, Search, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  type AuctionState,
  type Player,
  type RoomSnapshot,
  type RoomAction,
  PLAYER_ROLES,
  formatMoney,
  unitLabel,
  overseasModeOf,
  stageOf,
  hasPermission,
  downloadCsv,
} from '@/features/rooms/auction'
import { button, primary, field, panel, danger, ConfirmAction, PlayerAvatar } from './ui'

export default function PlayerPool({
  state,
  snapshot,
  act,
  busy,
  onNominate,
}: {
  state: AuctionState
  snapshot: RoomSnapshot
  act: RoomAction
  busy: boolean
  onNominate: () => void
}) {
  const [status, setStatus] = useState('Available')
  const [set, setSet] = useState('')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [edit, setEdit] = useState<Player | null>(null)
  const [base, setBase] = useState(0)
  const [newSet, setNewSet] = useState('General')
  const [add, setAdd] = useState(false)
  const [manual, setManual] = useState<Player>({
    name: '',
    role: 'BATTER',
    base: 1,
    set: 'General',
    overseas: false,
  })
  const unit = state.unit ?? 'lakhs',
    stage = stageOf(state),
    conduct = hasPermission(snapshot, 'auction_conduct'),
    manage = hasPermission(snapshot, 'auction_players'),
    overseas = overseasModeOf(state)
  const lists: Record<string, Player[]> = {
    Available: state.players ?? [],
    Sold: state.sold ?? [],
    Unsold: state.unsold ?? [],
    Deferred: state.skipped ?? [],
  }
  const list = lists[status],
    sets = [...new Set(list.map((p) => p.set || 'General'))]
  const filtered = list.filter(
    (p) =>
      (!set || (p.set || 'General') === set) &&
      (!role || p.role === role) &&
      (!q ||
        [p.name, p.country, p.club, p.team].some((v) =>
          v?.toLowerCase().includes(q.toLowerCase()),
        )),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / 20)),
    current = Math.min(page, pages),
    canNominate = conduct && stage === 'live' && !state.lot && !state.paused
  return (
    <section className={panel + ' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">Player pool and sets</h2>
        <button
          className={button}
          onClick={() =>
            downloadCsv('auction-' + status.toLowerCase() + '.csv', [
              [
                'Player',
                'Role',
                'Set',
                ...(overseas !== 'disabled' ? ['Country', 'Overseas'] : []),
                'Base (' + unit + ')',
                'Team',
                'Sold price',
              ],
              ...filtered.map((p) => [
                p.name,
                p.role,
                p.set,
                ...(overseas !== 'disabled' ? [p.country, p.overseas ? 'Yes' : 'No'] : []),
                p.base,
                p.team,
                p.price,
              ]),
            ])
          }
        >
          <Download size={15} /> Export filtered
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(lists).map(([name, arr]) => (
          <button
            key={name}
            className={
              'rounded-xl border p-3 text-left ' +
              (status === name ? 'border-blue-500 bg-blue-500/10' : 'border-navy-700 bg-navy-950')
            }
            onClick={() => {
              setStatus(name)
              setSet('')
              setPage(1)
            }}
          >
            <p className="text-xs text-ink-400">{name}</p>
            <p className="text-xl font-extrabold">{arr.length}</p>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="relative grow">
          <Search className="absolute left-3 top-3 text-ink-400" size={16} />
          <input
            className={field + ' w-full pl-9'}
            placeholder="Search player, team or club"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <select
          aria-label="Player set"
          className={field}
          value={set}
          onChange={(e) => {
            setSet(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All sets</option>
          {sets.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Playing role"
          className={field}
          value={role}
          onChange={(e) => {
            setRole(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All roles</option>
          {PLAYER_ROLES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {manage && stage === 'ready' && state.mode === 'custom' && (
          <button className={primary} onClick={() => setAdd(!add)}>
            <Plus size={15} /> Add player
          </button>
        )}
      </div>
      {add && (
        <div className="grid gap-2 rounded-xl border border-navy-700 p-3 sm:grid-cols-3">
          <input
            className={field}
            placeholder="Name"
            value={manual.name}
            onChange={(e) => setManual({ ...manual, name: e.target.value })}
          />
          <select
            className={field}
            value={manual.role}
            onChange={(e) => setManual({ ...manual, role: e.target.value })}
          >
            {PLAYER_ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <input
            className={field}
            type="number"
            min={1}
            aria-label={'Base price ' + unitLabel(unit)}
            value={manual.base}
            onChange={(e) => setManual({ ...manual, base: +e.target.value })}
          />
          <input
            className={field}
            placeholder="Set"
            value={manual.set}
            onChange={(e) => setManual({ ...manual, set: e.target.value })}
          />
          {overseas !== 'disabled' && (
            <>
              <input
                className={field}
                placeholder="Country"
                value={manual.country ?? ''}
                onChange={(e) => setManual({ ...manual, country: e.target.value })}
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!manual.overseas}
                  onChange={(e) => setManual({ ...manual, overseas: e.target.checked })}
                />{' '}
                Overseas
              </label>
            </>
          )}
          <button
            className={primary}
            disabled={busy || !manual.name.trim()}
            onClick={async () => {
              if (await act('add_player', { player: manual })) {
                setAdd(false)
                setManual({ ...manual, name: '' })
              }
            }}
          >
            Save player
          </button>
        </div>
      )}
      {edit && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-blue-500/50 bg-blue-500/5 p-3">
          <div className="grow">
            <p className="font-semibold">{edit.name}</p>
            <p className="text-xs text-ink-400">
              Edit the upcoming player (IPL base price is locked).
            </p>
          </div>
          <label className="text-xs text-ink-400">
            Base price
            <input
              type="number"
              min={1}
              disabled={state.mode === 'ipl2027'}
              className={field + ' block w-32'}
              value={base}
              onChange={(e) => setBase(+e.target.value)}
            />
          </label>
          <label className="text-xs text-ink-400">
            Set
            <input
              className={field + ' block'}
              value={newSet}
              onChange={(e) => setNewSet(e.target.value)}
            />
          </label>
          <ConfirmAction
            className={primary}
            label="Save"
            title="Update upcoming player?"
            description="The updated set and base price will be visible to everyone."
            disabled={busy}
            run={async () => {
              const ok = await act('edit_player', { name: edit.name, base, set: newSet })
              if (ok) setEdit(null)
              return ok
            }}
          />
          <button className={button} onClick={() => setEdit(null)}>
            Cancel
          </button>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-navy-700">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-800 text-xs text-ink-400">
            <tr>
              {[
                'Player',
                'Role',
                'Set',
                ...(overseas !== 'disabled' ? ['Eligibility'] : []),
                'Base price',
                ...(status === 'Sold' ? ['Sold to', 'Price'] : []),
                ...(status === 'Available' && (manage || conduct) ? ['Actions'] : []),
              ].map((h) => (
                <th key={h} className="whitespace-nowrap p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice((current - 1) * 20, current * 20).map((p) => (
              <tr key={p.name} className="border-t border-navy-700 align-middle">
                <td className="p-2">
                  <div className="flex min-w-40 items-center gap-2">
                    <PlayerAvatar player={p} size="h-9 w-9" />
                    <span className="font-semibold">{p.name}</span>
                  </div>
                </td>
                <td className="p-3 whitespace-nowrap">{p.role ?? '—'}</td>
                <td className="p-3">{p.set || 'General'}</td>
                {overseas !== 'disabled' && (
                  <td className="p-3">
                    <span className={p.overseas ? 'text-status-warning' : 'text-ink-400'}>
                      {p.overseas ? 'Overseas' : 'Local'}
                    </span>
                    <span className="block text-xs text-ink-400">{p.country}</span>
                  </td>
                )}
                <td className="p-3 whitespace-nowrap font-medium">
                  {formatMoney(p.base ?? 0, unit)}
                </td>
                {status === 'Sold' && (
                  <>
                    <td className="p-3">{p.team}</td>
                    <td className="p-3 whitespace-nowrap text-status-success">
                      {formatMoney(p.price ?? 0, unit)}
                    </td>
                  </>
                )}
                {status === 'Available' && (manage || conduct) && (
                  <td className="p-2">
                    <div className="flex flex-wrap gap-1">
                      {conduct && (
                        <button
                          className={primary}
                          disabled={busy || !canNominate}
                          onClick={async () => {
                            if (await act('nominate', { name: p.name })) onNominate()
                          }}
                        >
                          Nominate
                        </button>
                      )}
                      {conduct &&
                        stage === 'live' &&
                        !state.recallRound &&
                        state.recallEnabled !== false && (
                          <button
                            className={button}
                            disabled={busy || !!state.lot}
                            onClick={() => void act('skip_player', { name: p.name })}
                          >
                            Defer
                          </button>
                        )}
                      {manage && stage !== 'completed' && (
                        <button
                          className={button}
                          disabled={busy}
                          onClick={() => {
                            setEdit(p)
                            setBase(p.base ?? 1)
                            setNewSet(p.set || 'General')
                          }}
                        >
                          Edit
                        </button>
                      )}
                      {manage && stage === 'ready' && state.mode === 'custom' && (
                        <ConfirmAction
                          className={danger}
                          label="Remove"
                          title="Remove available player?"
                          description="This player will be removed from the not-started auction."
                          disabled={busy}
                          run={() => act('remove_player', { name: p.name })}
                        />
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="p-8 text-center text-ink-400">No matching players.</p>}
      </div>
      <div className="flex items-center justify-between text-sm text-ink-400">
        <button className={button} disabled={current <= 1} onClick={() => setPage(current - 1)}>
          <ChevronLeft size={15} /> Previous
        </button>
        <span>
          {filtered.length} players · {current}/{pages}
        </span>
        <button className={button} disabled={current >= pages} onClick={() => setPage(current + 1)}>
          Next <ChevronRight size={15} />
        </button>
      </div>
    </section>
  )
}
