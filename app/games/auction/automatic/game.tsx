'use client'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import { createAutomaticGame, joinAutomaticGame } from '@/features/rooms/automatic-actions'
import { IPL_TEAMS, assessTeams, type AutoGame, type AutoSummary } from '@/features/rooms/automatic'
import {
  bidRestriction,
  minimumBid,
  maxBid,
  formatMoney,
  squadOf,
  timeLabel,
  downloadCsv,
} from '@/features/rooms/auction'
import {
  panel,
  field,
  primary,
  button,
  Metric,
  Notice,
  TeamMark,
  PlayerAvatar,
} from '@/components/auction/ui'
import { Gavel, Users, ArrowRight, Copy, Download, Star } from 'lucide-react'
import AuctionRoomChat from '@/components/auction/room-chat'
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
export default function AutomaticGame({
  initialMode,
  initialGame,
}: {
  initialMode: 'solo' | 'multi'
  initialGame: string
}) {
  // Lobby settings and the selected game are independent of view filters.
  const [mode, setMode] = useState(initialMode)
  const [team, setTeam] = useState('RCB')
  const [difficulty, setDifficulty] = useState('medium')
  const [duration, setDuration] = useState(20)
  const [code, setCode] = useState('')
  const [id, setId] = useState(initialGame)
  const [game, setGame] = useState<AutoGame | null>(null)
  const [recent, setRecent] = useState<AutoSummary[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('live')
  const [search, setSearch] = useState('')
  const [chosenTeam, setChosenTeam] = useState('')
  const [now, setNow] = useState(0)
  const [poolPage, setPoolPage] = useState(0)
  // Refs guard against overlapping reads and actions without causing renders.
  const client = useRef<ReturnType<typeof createBrowserSupabase> | null>(null)
  const current = useRef('')
  const snapshot = useRef<AutoGame | null>(null)
  const reading = useRef(false)
  const acting = useRef(false)
  const offset = useRef(0)
  const enter = useCallback((gameId: string) => {
    current.current = gameId
    snapshot.current = null
    setGame(null)
    setId(gameId)
    setError('')
    setTab('live')
    window.history.replaceState(null, '', '/games/auction/automatic?game=' + gameId)
  }, [])
  // Request the current version; the server can return a smaller unchanged response.
  const refresh = useCallback(async (gameId: string) => {
    if (!client.current || reading.current || current.current !== gameId) return
    reading.current = true
    try {
      const { data, error } = await client.current.rpc('auto_ipl_read', {
        p_id: gameId,
        p_version: snapshot.current?.version ?? null,
      })
      if (error) throw Error(error.message)
      if (current.current !== gameId) return
      if (data?.unchanged && snapshot.current) {
        offset.current = Date.parse(data.serverTime) - Date.now()
        setNow(Date.parse(data.serverTime))
        const x = { ...snapshot.current, watchlist: data.watchlist, serverTime: data.serverTime }
        snapshot.current = x
        setGame(x)
        return
      }
      const x = data as AutoGame
      if (snapshot.current && x.version < snapshot.current.version) return
      offset.current = Date.parse(x.serverTime) - Date.now()
      setNow(Date.parse(x.serverTime))
      snapshot.current = x
      setGame(x)
    } catch (e) {
      if (current.current === gameId) setError(errorText(e))
    } finally {
      reading.current = false
    }
  }, [])
  const list = useCallback(async () => {
    if (client.current) {
      const { data } = await client.current.rpc('auto_ipl_list')
      setRecent((data ?? []) as AutoSummary[])
    }
  }, [])
  useEffect(() => {
    client.current = createBrowserSupabase()
    const t = setTimeout(() => {
      void list()
      if (initialGame && /^[0-9a-f-]{36}$/i.test(initialGame)) enter(initialGame)
    }, 0)
    return () => clearTimeout(t)
  }, [initialGame, enter, list])
  // Advance the visible countdown locally, but let the server resolve bids and deadlines.
  useEffect(() => {
    if (!id) return
    current.current = id
    const t = setTimeout(() => void refresh(id), 0),
      poll = setInterval(() => void refresh(id), 1100),
      clock = setInterval(() => setNow(Date.now() + offset.current), 250)
    return () => {
      clearTimeout(t)
      clearInterval(poll)
      clearInterval(clock)
    }
  }, [id, refresh])
  // All mutations include the last observed version so the server can reject stale bids.
  async function action(name: string, value: Record<string, unknown> = {}) {
    if (!client.current || !snapshot.current || acting.current) return
    acting.current = true
    setBusy(true)
    setError('')
    try {
      const { error } = await client.current.rpc('auto_ipl_action', {
        p_id: id,
        p_version: snapshot.current.version,
        p_action: name,
        p_value: value,
      })
      if (error) throw Error(error.message)
      await refresh(id)
    } catch (e) {
      setError(errorText(e))
      await refresh(id)
    } finally {
      acting.current = false
      setBusy(false)
    }
  }
  async function create(join = false) {
    setBusy(true)
    setError('')
    try {
      const gid = join
        ? await joinAutomaticGame(code, team)
        : await createAutomaticGame(team, mode, difficulty, duration)
      enter(gid)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const leave = () => {
    current.current = ''
    snapshot.current = null
    setId('')
    setGame(null)
    setError('')
    window.history.replaceState(null, '', '/games/auction/automatic')
    void list()
  }
  // Search and rankings depend on the auction snapshot, not the clock tick.
  const players = game?.state.players
  const auctionState = game?.state
  const pool = useMemo(() => {
    if (tab !== 'pool') return []
    const query = search.toLowerCase()
    return (players ?? []).filter(
      (player) =>
        !query ||
        [player.name, player.role, player.set, player.country]
          .join(' ')
          .toLowerCase()
          .includes(query),
    )
  }, [players, search, tab])
  const rankings = useMemo(
    () => (tab === 'results' && auctionState ? assessTeams(auctionState) : []),
    [tab, auctionState],
  )

  if (!id)
    return (
      <div className="space-y-4">
        <header className="premium-home-hero rounded-2xl p-5">
          <h1 className="text-2xl font-black sm:text-3xl">Automatic IPL Auction</h1>
          <p className="text-ink-400">
            Choose a franchise. Computer-controlled teams and an automatic auctioneer run every lot.
          </p>
        </header>
        {error && <Notice error>{error}</Notice>}
        <div className="grid gap-4 md:grid-cols-2">
          <section className={panel + ' space-y-3'}>
            <h2 className="text-xl font-bold">New Game</h2>
            {[
              {
                label: 'Mode',
                options: ['solo', 'multi'],
                selected: mode,
                choose: (v: string) => setMode(v === 'solo' ? 'solo' : 'multi'),
              },
              { label: 'Your Franchise', options: IPL_TEAMS, selected: team, choose: setTeam },
              {
                label: 'Difficulty',
                options: ['easy', 'medium', 'hard'],
                selected: difficulty,
                choose: setDifficulty,
              },
            ].map(({ label, options, selected, choose }) => (
              <fieldset key={label}>
                <legend className="mb-2 text-sm font-bold">{label}</legend>
                <div className="flex flex-wrap gap-2">
                  {options.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected === value}
                      className="quiz-length min-h-11 flex-auto rounded-xl border px-3 py-2 text-sm font-bold capitalize"
                      onClick={() => choose(value)}
                    >
                      {value === 'solo'
                        ? 'Single Player'
                        : value === 'multi'
                          ? 'Multiplayer'
                          : value}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <label className="block text-sm">
              Timer per Bid (Seconds)
              <input
                type="number"
                min={8}
                max={120}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className={field + ' block w-full'}
              />
            </label>
            <button className={button} onClick={() => setDuration(8)}>
              Accelerated Mode · 8s
            </button>
            <button className={primary + ' w-full'} disabled={busy} onClick={() => void create()}>
              Create Game <ArrowRight size={16} />
            </button>
          </section>
          <section className={panel + ' space-y-3'}>
            <h2 className="text-xl font-bold">Join Friends</h2>
            <p className="text-sm text-ink-400">
              Choose an unoccupied franchise in a multiplayer lobby.
            </p>
            <input
              className={field + ' w-full'}
              placeholder="Invitation code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <select
              className={field + ' w-full'}
              aria-label="Franchise"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
            >
              {IPL_TEAMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button
              className={primary + ' w-full'}
              disabled={busy || !code.trim()}
              onClick={() => void create(true)}
            >
              Join Game
            </button>
          </section>
        </div>
        <section className={panel + ' space-y-2'}>
          <h2 className="font-bold">Saved Games</h2>
          {recent.map((r) => (
            <button
              className={button + ' w-full justify-between'}
              key={r.id}
              onClick={() => enter(r.id)}
            >
              <span>
                {r.team} · {r.mode} · {r.stage}
              </span>
              <span>Resume →</span>
            </button>
          ))}
          {!recent.length && <p className="text-sm text-ink-400">No saved games yet.</p>}
        </section>
      </div>
    )
  if (!game)
    return (
      <div className="space-y-3">
        <button className={button} onClick={leave}>
          ← All Automatic Games
        </button>
        {error ? <Notice error>{error}</Notice> : <p>Connecting to game…</p>}
      </div>
    )
  const s = game.state,
    remaining = s.deadline ? Math.max(0, Math.ceil((Date.parse(s.deadline) - now) / 1000)) : 0,
    restricted = bidRestriction(s, game.team, remaining),
    passed = s.passed?.includes(game.team),
    myTeam = s.teams?.[game.team],
    displayTeam = chosenTeam || game.team,
    allTeams = Object.keys(s.teams ?? {})
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <button className={button} onClick={leave}>
          ← Save & Leave
        </button>
        <div className="flex gap-2 items-center">
          <span className="text-xs text-ink-400">Saved automatically · {game.difficulty}</span>
          {game.mode === 'multi' && (
            <button
              className={button}
              onClick={() => void navigator.clipboard.writeText(game.code)}
            >
              <Copy size={15} /> {game.code}
            </button>
          )}
        </div>
      </div>
      {error && <Notice error>{error}</Notice>}
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-700 bg-navy-900 p-4">
        <div className="flex items-center gap-3">
          <TeamMark name={game.team} />
          <div>
            <h1 className="text-2xl font-black">{game.team} · IPL Auction</h1>
            <p className="text-sm text-ink-400 capitalize">
              {game.mode} · {game.stage} · Automatic Auctioneer
            </p>
          </div>
        </div>
        <span className="text-blue-400 font-bold">
          {game.members.length} human / {10 - game.members.length} computer teams
        </span>
      </header>
      {game.mode === 'multi' && (
        <AuctionRoomChat key={game.id} scope="automatic" roomId={game.id} />
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric label="Your Budget" value={formatMoney(myTeam?.purse ?? 0)} />
        <Metric label="Your Squad" value={squadOf(s, game.team).length + '/25'} />
        <Metric
          label="Overseas"
          value={squadOf(s, game.team).filter((p) => p.overseas).length + '/8'}
        />
        <Metric label="Players Remaining" value={s.players?.length ?? 0} />
      </div>
      <nav className="live-workspace-tabs flex flex-wrap gap-2" aria-label="Auction Views">
        {[
          ['live', 'Auction desk'],
          ['pool', 'Player pool & watchlist'],
          ['teams', 'Team squads'],
          ['results', 'Results & ranking'],
        ].map(([t, label]) => (
          <button key={t} className={tab === t ? primary : button} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'live' && game.stage === 'lobby' && (
        <section className={panel + ' space-y-4'}>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Users size={20} /> Franchise Lobby
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {allTeams.map((t) => (
              <div className="rounded-lg border border-navy-700 p-3" key={t}>
                <b>{t}</b>
                <p className="text-xs text-ink-400">
                  {game.members.find((m) => m.team === t)?.name ?? 'Computer'}
                </p>
              </div>
            ))}
          </div>
          {game.host ? (
            <button className={primary} disabled={busy} onClick={() => void action('start')}>
              <Gavel size={16} /> Start Automatic Auction
            </button>
          ) : (
            <p className="text-ink-400">Waiting for the lobby host to start.</p>
          )}
        </section>
      )}
      {tab === 'live' && game.stage === 'live' && (
        <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
          <section className={panel + ' auction-broadcast space-y-4'}>
            {s.lot ? (
              <>
                <div className="flex flex-wrap justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <PlayerAvatar player={s.lot} />
                    <div>
                      <p className="text-sm font-bold text-orange-400">
                        {s.recallRound ? 'Recall round' : s.lot.set}
                      </p>
                      <h2 className="text-3xl font-black">{s.lot.name}</h2>
                      <p className="text-ink-400">
                        {s.lot.role} · {s.lot.country} · {s.lot.overseas ? 'Overseas' : 'Domestic'}
                      </p>
                    </div>
                  </div>
                  <div
                    className={
                      'rounded-xl border p-3 text-center ' +
                      (remaining <= 5
                        ? 'border-red-500 text-status-error'
                        : 'border-blue-500/50 text-blue-400')
                    }
                  >
                    <p className="text-xs">Bidding closes</p>
                    <span className="text-3xl font-black tabular-nums">{timeLabel(remaining)}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Metric
                    label={s.leader ? 'Current bid · ' + s.leader : 'Base price'}
                    value={formatMoney(s.bid ?? 0)}
                  />
                  <Metric
                    label="Your Maximum Legal Bid"
                    value={formatMoney(maxBid(s, game.team))}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={primary + ' grow'}
                    disabled={busy || !!restricted || !!passed}
                    onClick={() => void action('bid')}
                  >
                    Bid {formatMoney(minimumBid(s))}
                  </button>
                  <button
                    className={button}
                    disabled={busy || passed || remaining === 0}
                    onClick={() =>
                      void action('pass', { player: s.lot?.name, recall: !!s.recallRound })
                    }
                  >
                    {passed ? 'Skipped' : 'Skip player'}
                  </button>
                </div>
                <p role="status" className="text-sm text-ink-400">
                  {passed
                    ? 'You skipped this player. '
                    : 'Skipping ends your bidding for this player. '}
                  {s.leader === game.team && 'Your leading bid still stands. '}
                  {game.mode === 'multi'
                    ? `Computer bids resolve immediately once everyone skips (${s.passed?.length ?? 0}/${game.members.length}).`
                    : 'Computer bids resolve immediately when you skip.'}
                </p>
                {restricted && !passed && <p className="text-sm text-ink-400">{restricted}</p>}
              </>
            ) : (
              <div key={s.lastResult?.player ?? "waiting"} data-result={s.lastResult?.status} className="auction-result py-10 text-center">
                <h2 className="text-xl font-bold">
                  {s.lastResult
                    ? s.lastResult.status === 'sold'
                      ? s.lastResult.player + ' sold to ' + s.lastResult.team
                      : s.lastResult.player + ' unsold'
                    : 'Auctioneer preparing first nomination'}
                </h2>
                <p className="text-ink-400">
                  {s.lastResult?.amount
                    ? formatMoney(s.lastResult.amount)
                    : 'Preparing the next nomination…'}
                </p>
              </div>
            )}
          </section>
          <section className={panel + ' space-y-2'}>
            <h3 className="font-bold">Live Bids</h3>
            {(s.lotBids ?? [])
              .slice()
              .reverse()
              .slice(0, 10)
              .map((b, i) => (
                <div className="flex justify-between border-b border-navy-700 p-2 text-sm" key={i}>
                  <span>
                    {b.team} · {b.actor}
                  </span>
                  <b>{formatMoney(b.amount)}</b>
                </div>
              ))}
            <h3 className="mt-3 font-bold">Franchise Purses</h3>
            {allTeams.map((t) => (
              <div className="flex justify-between text-sm" key={t}>
                <span>
                  {t} {game.members.some((m) => m.team === t) ? '· Human' : '· Bot'}
                </span>
                <b>{formatMoney(s.teams?.[t]?.purse ?? 0)}</b>
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === 'live' && game.stage === 'completed' && (
        <section className={panel + ' text-center space-y-3'}>
          <h2 className="text-3xl font-black">Auction Completed</h2>
          <p className="text-ink-400">View your squad assessment and transaction history.</p>
          <button className={primary} onClick={() => setTab('results')}>
            View Results
          </button>
        </section>
      )}
      {tab === 'pool' && (
        <section className={panel + ' space-y-3'}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Available Players · {game.watchlist.length} Targets</h2>
            <input
              className={field}
              placeholder="Search name, role, set"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPoolPage(0)
              }}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-800">
                <tr>
                  {['Player', 'Role', 'Set', 'Base', 'Watch'].map((x) => (
                    <th className="p-2" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pool.slice(poolPage * 25, poolPage * 25 + 25).map((p) => (
                  <tr className="border-b border-navy-700" key={p.name}>
                    <td className="p-2">{p.name}</td>
                    <td>{p.role}</td>
                    <td>{p.set}</td>
                    <td>{formatMoney(p.base ?? 0)}</td>
                    <td>
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() =>
                          void action('watchlist', {
                            players: game.watchlist.includes(p.name)
                              ? game.watchlist.filter((n) => n !== p.name)
                              : [...game.watchlist, p.name],
                          })
                        }
                      >
                        <Star
                          size={15}
                          fill={game.watchlist.includes(p.name) ? 'currentColor' : 'none'}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-between">
            <button
              className={button}
              disabled={poolPage === 0}
              onClick={() => setPoolPage((x) => x - 1)}
            >
              Previous
            </button>
            <span>{pool.length} players</span>
            <button
              className={button}
              disabled={(poolPage + 1) * 25 >= pool.length}
              onClick={() => setPoolPage((x) => x + 1)}
            >
              Next
            </button>
          </div>
        </section>
      )}
      {tab === 'teams' && (
        <section className={panel + ' space-y-3'}>
          <select
            className={field}
            value={displayTeam}
            onChange={(e) => setChosenTeam(e.target.value)}
          >
            {allTeams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <h2 className="font-bold">
            {displayTeam} · {formatMoney(s.teams?.[displayTeam]?.purse ?? 0)} Remaining
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {squadOf(s, displayTeam).map((p) => (
              <div className="rounded border border-navy-700 p-3" key={p.name}>
                <b>{p.name}</b>
                <p className="text-xs text-ink-400">
                  {p.role ?? 'Role not supplied'} · {formatMoney(p.price ?? 0)} ·{' '}
                  {p.team ? 'Purchased' : 'Retained'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === 'results' && (
        <section className={panel + ' space-y-3'}>
          <h2 className="font-bold">
            Squad Assessment {game.stage !== 'completed' ? '(provisional)' : ''}
          </h2>
          <p className="text-sm text-ink-400">
            Game score based on squad size, known role diversity and remaining budget. Retained
            player roles not supplied in the source do not count toward diversity.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-800">
                <tr>
                  {['Rank', 'Team', 'Squad', 'Overseas', 'Remaining', 'Score'].map((x) => (
                    <th className="p-2" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rankings.map((r, i) => (
                  <tr key={r.team} className="border-b border-navy-700">
                    <td className="p-2">{i + 1}</td>
                    <td>{r.team}</td>
                    <td>{r.squad}</td>
                    <td>{r.overseas}</td>
                    <td>{formatMoney(r.remaining)}</td>
                    <td>{r.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            className={button}
            onClick={() =>
              downloadCsv('ipl-game-results.csv', [
                ['Player', 'Team', 'Price lakh'],
                ...(s.sold ?? []).map((x) => [x.name, x.team, x.price]),
              ])
            }
          >
            <Download size={16} /> Export Results
          </button>
          <h3 className="font-bold">Transactions</h3>
          <div className="max-h-80 overflow-y-auto">
            {(s.sold ?? [])
              .slice()
              .reverse()
              .map((p) => (
                <div
                  className="flex justify-between border-b border-navy-700 p-2 text-sm"
                  key={p.name}
                >
                  <span>
                    {p.name} · {p.team}
                  </span>
                  <b>{formatMoney(p.price ?? 0)}</b>
                </div>
              ))}
          </div>
          <h3 className="font-bold">Unsold ({s.unsold?.length ?? 0})</h3>
          <p className="text-sm text-ink-400">{(s.unsold ?? []).map((p) => p.name).join(', ')}</p>
        </section>
      )}
    </div>
  )
}
