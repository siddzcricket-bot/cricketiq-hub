'use client'

import { useState } from 'react'
import { Download, Send, ShieldCheck, Star, Users } from 'lucide-react'
import {
  type RoomSnapshot,
  type AuctionState,
  type RoomAction,
  type Watch,
  type Unit,
  PLAYER_ROLES,
  hasPermission,
  formatMoney,
  squadOf,
  maxBid,
  minimumBid,
  allAvailable,
  overseasModeOf,
  clockText,
  downloadCsv,
  bidRestriction,
} from '@/features/rooms/auction'
import { button, primary, field, panel, Metric, TeamMark, ConfirmAction } from './ui'
import { PermissionEditor, ReclaimControls } from './participants'

export default function TeamWorkspace({
  snapshot,
  state,
  act,
  teamAct,
  busy,
  remaining,
}: {
  snapshot: RoomSnapshot
  state: AuctionState
  act: RoomAction
  teamAct: RoomAction
  busy: boolean
  remaining: number | null
}) {
  const team = snapshot.member?.team ?? '',
    data = snapshot.workspace?.data ?? {},
    squad = squadOf(state, team),
    unit: Unit = state.unit ?? 'lakhs'
  const purse = state.teams?.[team]?.purse ?? 0,
    slots = Math.max(0, (state.maxSquad ?? 25) - squad.length)
  const [tab, setTab] = useState('Squad')
  const [player, setPlayer] = useState('')
  const [priority, setPriority] = useState<Watch['priority']>('medium')
  const [target, setTarget] = useState(0)
  const [lineup, setLineup] = useState<string[]>(data.lineup ?? [])
  const [allocations, setAllocations] = useState<Record<string, number>>(data.allocations ?? {})
  const [message, setMessage] = useState('')
  const [suggest, setSuggest] = useState(0)
  const [suggestReason, setSuggestReason] = useState('')
  const [staffRole, setStaffRole] = useState('analyst')
  const [staffId, setStaffId] = useState('')
  const available = allAvailable(state)
    .filter((p, i, all) => all.findIndex((a) => a.name === p.name) === i)
    .sort((a, b) => a.name.localeCompare(b.name))
  const selected = available.some((p) => p.name === player) ? player : (available[0]?.name ?? '')
  const validLineup = lineup.filter((n) => squad.some((p) => p.name === n))
  const canStrategy = hasPermission(snapshot, 'strategy'),
    canLineup = hasPermission(snapshot, 'lineup'),
    canBid = hasPermission(snapshot, 'bid')
  const allocated = Object.values(allocations).reduce((a, b) => a + b, 0)
  const restriction = bidRestriction(state, team, remaining)
  const myTarget = data.watchlist?.find((w) => w.player === state.lot?.name)?.target ?? 0
  if (!team) return <p>Team membership required.</p>
  async function postMessage() {
    if (await teamAct('message', { message })) {
      setMessage('')
    }
  }
  return (
    <div className="space-y-4">
      <section className={panel + ' space-y-4'}>
        <div className="flex items-center gap-3">
          <TeamMark
            name={team}
            color={state.teams?.[team]?.color}
            logo={state.teams?.[team]?.logo_url}
          />
          <div>
            <h2 className="text-xl font-extrabold">{team}</h2>
            <p className="text-xs text-ink-400 capitalize">
              {snapshot.member?.role.replaceAll('-', ' ')} · Private team workspace
            </p>
          </div>
          <span className="ml-auto flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-status-success">
            <ShieldCheck size={14} /> Team only
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric
            label="Remaining Purse"
            value={formatMoney(purse, unit)}
            color="text-status-success"
          />
          <Metric
            label="Squad Slots Left"
            value={slots}
            detail={squad.length + '/' + (state.maxSquad ?? 25) + ' filled'}
          />
          <Metric label="Maximum Eligible Bid" value={formatMoney(maxBid(state, team), unit)} />
          <Metric
            label="Average per Slot"
            value={formatMoney(slots ? Math.floor(purse / slots) : 0, unit)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLAYER_ROLES.map((role) => (
            <Metric
              key={role}
              label={role.replace('-', ' ').toLowerCase()}
              value={squad.filter((p) => p.role?.toUpperCase() === role).length}
            />
          ))}
        </div>
        {squad.some((p) => !p.role) && (
          <p className="text-xs text-ink-400">
            {squad.filter((p) => !p.role).length} retained players do not have a role in the source
            snapshot; role totals exclude them.
          </p>
        )}
        {overseasModeOf(state) !== 'disabled' && (
          <p className="text-sm text-ink-400">
            Overseas players: {squad.filter((p) => p.overseas).length}
            {overseasModeOf(state) === 'limited' ? ' / ' + state.maxOverseas : ''}
          </p>
        )}
        {state.stage === 'ready' &&
          (canBid ||
            hasPermission(snapshot, 'team_delegate') ||
            hasPermission(snapshot, 'team_staff')) && (
            <button
              className={primary}
              disabled={busy}
              onClick={() => void act('ready', { ready: !state.readyTeams?.includes(team) })}
            >
              {state.readyTeams?.includes(team) ? 'Ready ✓ · mark not ready' : 'Mark team ready'}
            </button>
          )}
      </section>
      <nav
        aria-label="Team Workspace Tabs"
        className="flex flex-wrap gap-1 rounded-xl border border-navy-700 bg-navy-900 p-2"
      >
        {['Squad', 'Watchlist', 'Playing XI', 'Budget plan', 'Discussion', 'Staff'].map((t) => (
          <button
            key={t}
            className="auction-tab"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === 'Squad' && (
        <section className={panel + ' space-y-3'}>
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="text-lg font-bold">My Squad</h3>
            <button
              className={button}
              onClick={() =>
                downloadCsv(team + '-squad.csv', [
                  ['Player', 'Role', 'Status', 'Price (' + unit + ')'],
                  ...squad.map((p) => [p.name, p.role, p.team ? 'Purchased' : 'Retained', p.price]),
                ])
              }
            >
              <Download size={15} /> Export Squad
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {[
              ['Retained players', state.teams?.[team]?.retained ?? []],
              ['Purchased players', (state.sold ?? []).filter((p) => p.team === team)],
            ].map(([title, items]) => (
              <div
                key={String(title)}
                className="rounded-xl border border-navy-700 bg-navy-950 p-3"
              >
                <h4 className="font-bold">{String(title)}</h4>
                {(items as typeof squad).map((p) => (
                  <div
                    key={p.name}
                    className="flex justify-between gap-2 border-b border-navy-700 py-2 text-sm"
                  >
                    <span>
                      {p.name}
                      <span className="block text-xs text-ink-400">{p.role ?? 'Retained'}</span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">
                      {formatMoney(p.price ?? 0, unit)}
                    </span>
                  </div>
                ))}
                {!(items as typeof squad).length && (
                  <p className="py-3 text-sm text-ink-400">No players</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === 'Watchlist' && (
        <section className={panel + ' space-y-3'}>
          <h3 className="flex gap-2 items-center text-lg font-bold">
            <Star size={20} /> Private Player Watchlist
          </h3>
          <p className="text-sm text-ink-400">
            Target prices are private guidance, not public bids.
          </p>
          {canStrategy && (
            <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
              <select
                className={field}
                value={selected}
                onChange={(e) => setPlayer(e.target.value)}
              >
                {available.map((p) => (
                  <option key={p.name}>{p.name}</option>
                ))}
              </select>
              <select
                className={field}
                value={priority}
                onChange={(e) => setPriority(e.target.value as Watch['priority'])}
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
              <input
                className={field}
                type="number"
                min={0}
                aria-label="Private Target Price"
                value={target}
                onChange={(e) => setTarget(+e.target.value)}
              />
              <button
                className={primary}
                disabled={busy || !selected}
                onClick={() => void teamAct('watch', { player: selected, priority, target })}
              >
                Save Target
              </button>
            </div>
          )}
          {(data.watchlist ?? []).map((w) => (
            <div
              key={w.player}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-navy-700 p-3"
            >
              <div className="grow">
                <p className="font-semibold">{w.player}</p>
                <p className="text-xs text-ink-400">
                  {w.priority} priority · Target{' '}
                  {w.target ? formatMoney(w.target, unit) : 'not set'}
                </p>
              </div>
              {canStrategy && (
                <button
                  className={button}
                  disabled={busy}
                  onClick={() => void teamAct('watch', { player: w.player, remove: true })}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {!data.watchlist?.length && (
            <p className="text-sm text-ink-400">No shortlisted players yet.</p>
          )}
        </section>
      )}
      {tab === 'Playing XI' && (
        <section className={panel + ' space-y-3'}>
          <div className="flex justify-between">
            <h3 className="text-lg font-bold">Playing XI</h3>
            <span className="text-blue-400">{validLineup.length}/11</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {squad.map((p) => (
              <label
                className="flex gap-2 rounded-lg border border-navy-700 p-3 text-sm"
                key={p.name}
              >
                <input
                  type="checkbox"
                  disabled={
                    !canLineup || (!validLineup.includes(p.name) && validLineup.length >= 11)
                  }
                  checked={validLineup.includes(p.name)}
                  onChange={(e) =>
                    setLineup((old) =>
                      e.target.checked ? [...old, p.name] : old.filter((n) => n !== p.name),
                    )
                  }
                />
                {p.name} <span className="ml-auto text-xs text-ink-400">{p.role}</span>
              </label>
            ))}
          </div>
          {canLineup && (
            <button
              className={primary}
              disabled={busy}
              onClick={() => void teamAct('lineup', { players: validLineup })}
            >
              Save Playing XI
            </button>
          )}
          <button className={button} onClick={() => setLineup(data.lineup ?? [])}>
            Refresh Saved XI
          </button>
        </section>
      )}
      {tab === 'Budget plan' && (
        <section className={panel + ' space-y-3'}>
          <h3 className="text-lg font-bold">Role-based Budget Allocation</h3>
          <p className="text-sm text-ink-400">
            Remaining: {formatMoney(purse, unit)} · Allocated: {formatMoney(allocated, unit)} ·
            Unallocated: {formatMoney(Math.max(0, purse - allocated), unit)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {PLAYER_ROLES.map((role) => (
              <label key={role} className="text-sm text-ink-400">
                {role}
                <input
                  type="number"
                  min={0}
                  disabled={!canStrategy}
                  className={field + ' mt-1 block w-full'}
                  value={allocations[role] ?? 0}
                  onChange={(e) => setAllocations({ ...allocations, [role]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          {allocated > purse && (
            <p className="text-sm text-status-error">Allocations exceed the current purse.</p>
          )}
          {canStrategy && (
            <button
              className={primary}
              disabled={busy || allocated > purse}
              onClick={() => void teamAct('allocations', { allocations })}
            >
              Save Budget Plan
            </button>
          )}
          <button className={button} onClick={() => setAllocations(data.allocations ?? {})}>
            Load Saved Plan
          </button>
        </section>
      )}
      {tab === 'Discussion' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <section className={panel + ' space-y-3'}>
            <h3 className="text-lg font-bold">Team Discussion</h3>
            <div className="max-h-80 space-y-2 overflow-auto">
              {(data.messages ?? []).map((m, i) => (
                <div key={i} className="rounded-lg bg-navy-950 p-3">
                  <div className="flex justify-between gap-1 text-xs text-ink-400">
                    <strong>{m.author}</strong>
                    <span>{clockText(m.at)}</span>
                  </div>
                  <p className="mt-1 break-words text-sm">{m.message}</p>
                </div>
              ))}
            </div>
            <textarea
              className={field + ' w-full'}
              maxLength={500}
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Message your team"
            />
            <button
              className={primary}
              disabled={busy || !message.trim()}
              onClick={() => void postMessage()}
            >
              <Send size={15} /> Send Message
            </button>
          </section>
          <section className={panel + ' space-y-3'}>
            <h3 className="text-lg font-bold">Bid Recommendations</h3>
            <p className="text-sm text-ink-400">Suggestions do not place a public bid.</p>
            {state.lot && (
              <div className="grid gap-2 rounded-xl border border-navy-700 p-3">
                <p className="font-semibold">{state.lot.name}</p>
                <input
                  className={field}
                  type="number"
                  min={1}
                  placeholder="Suggested bid"
                  value={suggest || ''}
                  onChange={(e) => setSuggest(+e.target.value)}
                />
                <input
                  className={field}
                  maxLength={500}
                  placeholder="Reason / recommendation"
                  value={suggestReason}
                  onChange={(e) => setSuggestReason(e.target.value)}
                />
                <button
                  className={primary}
                  disabled={busy || !suggest || !suggestReason.trim()}
                  onClick={async () => {
                    if (await teamAct('suggest', { amount: suggest, message: suggestReason })) {
                      setSuggest(0)
                      setSuggestReason('')
                    }
                  }}
                >
                  Suggest Bid
                </button>
              </div>
            )}
            <div className="max-h-80 space-y-2 overflow-auto">
              {(data.suggestions ?? [])
                .slice()
                .reverse()
                .map((s, i) => (
                  <div key={i} className="rounded-lg border border-navy-700 p-3">
                    <p className="font-semibold">
                      {s.player} · {formatMoney(s.amount, unit)}
                    </p>
                    <p className="text-xs text-ink-400">
                      {s.author} · {clockText(s.at)}
                    </p>
                    <p className="mt-1 break-words text-sm">{s.message}</p>
                    {canBid && state.lot?.name === s.player && (
                      <ConfirmAction
                        label="Place Suggested Bid"
                        className={primary + ' mt-2'}
                        title="Place Official Bid?"
                        description={
                          'Bid ' +
                          formatMoney(s.amount, unit) +
                          (myTarget && s.amount > myTarget
                            ? ' — above your private target price.'
                            : '.')
                        }
                        disabled={
                          busy ||
                          !!restriction ||
                          s.amount < minimumBid(state) ||
                          s.amount > maxBid(state, team)
                        }
                        run={() => act('bid', { amount: s.amount })}
                      />
                    )}
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}
      {tab === 'Staff' && (
        <div className="space-y-3">
          <ReclaimControls snapshot={snapshot} act={act} busy={busy} />
          <section className={panel + ' space-y-3'}>
            <h3 className="flex gap-2 items-center text-lg font-bold">
              <Users size={20} /> Team Staff and Privileges
            </h3>
            <p className="text-sm text-ink-400">
              Owners and coaches can delegate eligible roles and transfer bidding power to
              authorised teammates.
            </p>
            {(snapshot.roster ?? [])
              .filter((m) => m.team === team)
              .map((m) => (
                <div key={m.user_id} className="space-y-2 rounded-xl border border-navy-700 p-3">
                  <p className="font-semibold">
                    {m.name ?? 'Participant'} ·{' '}
                    <span className="text-sm capitalize text-ink-400">
                      {m.role.replaceAll('-', ' ')}
                    </span>
                  </p>
                  <p className="text-xs text-ink-400">
                    {m.permissions.join(' · ') || 'View / suggest only'}
                  </p>
                  <PermissionEditor snapshot={snapshot} member={m} act={act} busy={busy} />
                </div>
              ))}
            {hasPermission(snapshot, 'team_staff') && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-ink-400">
                  Change Staff Role
                  <select
                    className={field + ' block'}
                    value={staffId}
                    onChange={(e) => setStaffId(e.target.value)}
                  >
                    <option value="">Choose Staff</option>
                    {(snapshot.roster ?? [])
                      .filter(
                        (m) =>
                          m.team === team &&
                          !['owner', 'head-coach'].includes(m.role) &&
                          m.user_id !== snapshot.userId,
                      )
                      .map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </label>
                <select
                  className={field}
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                >
                  {['co-owner', 'assistant-coach', 'analyst', 'manager'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <button
                  className={button}
                  disabled={busy || !staffId}
                  onClick={() => void act('team_role', { user_id: staffId, role: staffRole })}
                >
                  Update Role
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
