'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Clock,
  Download,
  Gavel,
  Maximize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  type AuctionState,
  type AuctionConfig,
  type RoomSnapshot,
  type RoomAction,
  stageOf,
  formatMoney,
  squadOf,
  maxBid,
  minimumBid,
  bidRestriction,
  hasPermission,
  overseasModeOf,
  timeLabel,
  clockText,
  downloadCsv,
} from '@/features/rooms/auction'
import { saveAuctionTemplate } from '@/features/rooms/actions'
import AuctionSetup from '@/components/auction/setup'
import Participants from '@/components/auction/participants'
import TeamWorkspace from '@/components/auction/team-workspace'
import PlayerPool from '@/components/auction/players'
import { TeamsOverview, AuctionHistory } from '@/components/auction/teams'
import {
  button,
  primary,
  field,
  panel,
  danger,
  success,
  Metric,
  TeamMark,
  PlayerAvatar,
  ConfirmAction,
  Notice,
} from '@/components/auction/ui'

// The client estimates the display time using the server clock offset.
// The database still decides whether a bid is on time.
function useAuctionClock(state: AuctionState, serverTime: string) {
  const [now, setNow] = useState(0)
  const offset = useRef(0)
  useEffect(() => {
    offset.current = Date.parse(serverTime) - Date.now()
  }, [serverTime])
  useEffect(() => {
    const tick = () => setNow(Date.now() + offset.current)
    const interval = setInterval(tick, 200)
    return () => clearInterval(interval)
  }, [])
  return state.paused
    ? (state.remainingSeconds ?? state.duration ?? 120)
    : state.deadline && now
      ? Math.max(0, Math.ceil((Date.parse(state.deadline) - now) / 1000))
      : null
}
function Timer({ state, remaining }: { state: AuctionState; remaining: number | null }) {
  const seconds = remaining ?? 0
  const urgent = remaining !== null && remaining <= 30 && !state.paused
  return (
    <div
      className={
        'rounded-2xl border p-4 ' +
        (urgent ? 'border-red-500/60 bg-red-500/5' : 'border-navy-700 bg-navy-950')
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-400">
          <Clock size={16} /> Bid timer
        </p>
        <span
          className={
            'text-4xl font-black tabular-nums ' + (urgent ? 'text-status-error' : 'text-ink-100')
          }
        >
          {remaining === null ? '—' : timeLabel(seconds)}
        </span>
      </div>
      <progress
        aria-label="Remaining Bid Time"
        className={'mt-2 h-2 w-full ' + (urgent ? 'accent-red-500' : 'accent-blue-500')}
        max={Math.max(state.duration ?? 120, seconds, 1)}
        value={seconds}
      />
      <p
        role="status"
        className={'mt-1 text-sm font-medium ' + (urgent ? 'text-status-error' : 'text-ink-400')}
      >
        {state.paused
          ? 'Auction paused'
          : remaining === 0
            ? 'Closing bidding'
            : remaining !== null && remaining <= 5
              ? 'Final 5 seconds!'
              : remaining !== null && remaining <= 15
                ? '15 seconds remaining'
                : urgent
                  ? '30 seconds remaining'
                  : 'Bidding window'}
      </p>
    </div>
  )
}

export default function AuctionDesk({
  snapshot,
  busy,
  act,
  teamAct,
  fail,
  projector = false,
}: {
  snapshot: RoomSnapshot
  busy: boolean
  act: RoomAction
  teamAct: RoomAction
  fail: (s: string) => void
  projector?: boolean
}) {
  const s = (snapshot.room!.state ?? {}) as AuctionState,
    stage = stageOf(s),
    unit = s.unit ?? 'lakhs',
    teams = s.teams ?? {},
    players = s.players ?? [],
    sold = s.sold ?? [],
    unsold = s.unsold ?? [],
    skipped = s.skipped ?? []
  const [tab, setTab] = useState(stage === 'live' || stage === 'completed' ? 'Desk' : 'Lobby')
  const [setFilter, setSetFilter] = useState('')
  const [selectedTeam, setSelectedTeam] = useState('')
  const [customBid, setCustomBid] = useState('')
  const [extra, setExtra] = useState(15)
  const [announcement, setAnnouncement] = useState('')
  const [templateName, setTemplateName] = useState('')
  const [timerSetting, setTimerSetting] = useState(s.duration ?? 120)
  const [reset, setReset] = useState(s.resetTimer !== false)
  const [sound, setSound] = useState(false)
  const [savedTemplate, setSavedTemplate] = useState(false)
  const [editingSetup, setEditingSetup] = useState(false)
  const remaining = useAuctionClock(s, snapshot.serverTime)
  const audioRef = useRef<AudioContext | null>(null)
  const warned = useRef('')
  const lastExpiry = useRef('')
  const canConduct = hasPermission(snapshot, 'auction_conduct'),
    canCorrect = hasPermission(snapshot, 'auction_correct'),
    canSetup = hasPermission(snapshot, 'auction_setup'),
    canFinish = hasPermission(snapshot, 'auction_finish'),
    canAnnounce = hasPermission(snapshot, 'auction_announce')
  const myTeam = snapshot.member?.team ?? '',
    canBid = !!myTeam && hasPermission(snapshot, 'bid'),
    restriction = myTeam ? bidRestriction(s, myTeam, remaining) : null
  const canParticipants =
    hasPermission(snapshot, 'auction_participants') ||
    hasPermission(snapshot, 'auction_delegate') ||
    (!myTeam && Object.keys(snapshot.member?.transferred_permissions ?? {}).length > 0)
  const sets = [...new Set(players.map((p) => p.set || 'General'))],
    activeSet = sets.includes(setFilter) ? setFilter : (sets[0] ?? ''),
    next = players.find((p) => (p.set || 'General') === activeSet)
  const watched = snapshot.workspace?.data.watchlist?.find((w) => w.player === s.lot?.name)
  const minimum = minimumBid(s),
    max = myTeam ? maxBid(s, myTeam) : 0
  const configured = Object.keys(teams).length > 0

  // A server deadline is authoritative. Versioned expiry is safe even when
  // multiple participants hit zero at the same time. Retry after a stale read.
  useEffect(() => {
    if (
      projector ||
      stage !== 'live' ||
      !s.lot ||
      s.paused ||
      remaining !== 0 ||
      busy ||
      (!snapshot.host && !snapshot.member) ||
      !s.deadline
    )
      return
    const key = s.deadline + '-' + snapshot.room?.version
    if (lastExpiry.current === key) return
    lastExpiry.current = key
    void act('expire', {}).then((ok) => {
      if (!ok)
        setTimeout(() => {
          if (lastExpiry.current === key) lastExpiry.current = ''
        }, 1200)
    })
  }, [
    projector,
    stage,
    s.lot,
    s.paused,
    remaining,
    busy,
    snapshot.host,
    snapshot.member,
    s.deadline,
    snapshot.room?.version,
    act,
  ])
  useEffect(() => {
    if (!sound || !s.lot || s.paused || remaining === null || remaining > 30) return
    const threshold = remaining <= 5 ? 5 : remaining <= 15 ? 15 : 30
    const key = s.deadline + '-' + threshold
    if (warned.current === key || !audioRef.current) return
    warned.current = key
    try {
      const a = audioRef.current,
        o = a.createOscillator(),
        g = a.createGain()
      o.type = 'sine'
      o.frequency.value = threshold === 5 ? 880 : 520
      g.gain.setValueAtTime(0.06, a.currentTime)
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.22)
      o.connect(g)
      g.connect(a.destination)
      o.start()
      o.stop(a.currentTime + 0.25)
    } catch {
      /* Sound is optional; visual warning is always shown. */
    }
  }, [sound, s.lot, s.deadline, s.paused, remaining])
  useEffect(
    () => () => {
      void audioRef.current?.close().catch(() => {})
    },
    [],
  )
  async function toggleSound() {
    if (sound) {
      setSound(false)
      return
    }
    try {
      audioRef.current ??= new AudioContext()
      await audioRef.current.resume()
      setSound(true)
    } catch {
      fail('Audio notifications not available in this browser')
    }
  }
  function exportResults() {
    downloadCsv('auction-results.csv', [
      [
        'Status',
        'Player',
        'Role',
        'Set',
        'Team',
        'Base (' + unit + ')',
        'Final price',
        'Remaining purse',
      ],
      ...Object.entries(teams).flatMap(([t, v]) =>
        (v.retained ?? []).map((p) => [
          'Retained',
          p.name,
          p.role,
          p.set,
          t,
          p.base,
          p.price,
          v.purse,
        ]),
      ),
      ...sold.map((p) => [
        'Sold',
        p.name,
        p.role,
        p.set,
        p.team,
        p.base,
        p.price,
        teams[p.team ?? '']?.purse,
      ]),
      ...unsold.map((p) => ['Unsold', p.name, p.role, p.set, '', p.base]),
      ...skipped.map((p) => ['Deferred', p.name, p.role, p.set, '', p.base]),
      ...players.map((p) => ['Available', p.name, p.role, p.set, '', p.base]),
    ])
  }
  if (projector)
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-blue-400">
              Live auction display
            </p>
            <h2 className="text-3xl font-black">{snapshot.room!.name}</h2>
          </div>
          <button
            className={button}
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})}
          >
            <Maximize size={16} /> Full Screen
          </button>
        </div>
        {s.announcement && (
          <div className="rounded-xl border border-blue-500/50 bg-blue-500/10 p-4 text-center text-xl font-bold">
            {s.announcement.message}
          </div>
        )}
        <div className={panel + ' grid gap-5 lg:grid-cols-2'}>
          <div className="flex items-center gap-4">
            {s.lot ? (
              <>
                <PlayerAvatar player={s.lot} size="h-32 w-32" />
                <div>
                  <p className="text-sm text-ink-400">
                    {s.lot.set || 'General'} · {s.lot.role}
                  </p>
                  <h2 className="text-4xl font-black">{s.lot.name}</h2>
                  <p className="mt-2 text-lg">Base {formatMoney(s.lot.base ?? 0, unit)}</p>
                </div>
              </>
            ) : (
              <div>
                <h2 className="text-4xl font-black">
                  {stage === 'completed'
                    ? 'Auction complete'
                    : (s.lastResult?.status?.toUpperCase() ?? 'Waiting for nomination')}
                </h2>
                {s.lastResult && (
                  <p className="mt-2 text-xl">
                    {s.lastResult.player} {s.lastResult.team ? '· ' + s.lastResult.team : ''}
                  </p>
                )}
              </div>
            )}
          </div>
          <div>
            <Timer state={s} remaining={remaining} />
            <p className="mt-3 text-sm text-ink-400">
              {s.leader ? 'Leading bid' : s.lot ? 'Opening price' : 'Latest result'}
            </p>
            <p className="text-5xl font-black text-orange-400">
              {formatMoney(s.bid || s.lot?.base || s.lastResult?.amount || 0, unit)}
            </p>
            <p className="text-2xl font-bold">{s.leader ?? s.lastResult?.team ?? '—'}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {Object.entries(teams).map(([t, v]) => (
            <div
              key={t}
              className={panel + (s.leader === t ? ' border-blue-500 ring-2 ring-blue-500/30' : '')}
            >
              <div className="flex gap-2 items-center">
                <TeamMark name={t} color={v.color} logo={v.logo_url} />
                <strong>{t}</strong>
              </div>
              <p className="mt-2 text-xl font-bold text-orange-400">{formatMoney(v.purse, unit)}</p>
              <p className="text-sm text-ink-400">
                {squadOf(s, t).length}/{s.maxSquad ?? 25} players
              </p>
            </div>
          ))}
        </div>
      </div>
    )
  if (!configured)
    return canSetup ? (
      <AuctionSetup act={act} busy={busy} fail={fail} />
    ) : (
      <div className={panel + ' p-10 text-center'}>
        <Gavel className="mx-auto mb-3 text-blue-400" size={40} />
        <h2 className="text-xl font-bold">Waiting for Auction Setup</h2>
        <p className="mt-2 text-sm text-ink-400">The auctioneer is configuring the room.</p>
        {canParticipants && (
          <Participants snapshot={snapshot} state={s} act={act} busy={busy} fail={fail} />
        )}
      </div>
    )

  if (editingSetup && stage === 'ready' && canSetup)
    return (
      <AuctionSetup
        initial={s as AuctionConfig}
        busy={busy}
        fail={fail}
        onCancel={() => setEditingSetup(false)}
        act={async (a, p) => {
          const ok = await act(a, p)
          if (ok) setEditingSetup(false)
          return ok
        }}
      />
    )

  const tabs = [
    'Lobby',
    'Desk',
    'Player sets',
    'Teams',
    ...(myTeam ? ['My team'] : []),
    ...(canParticipants ? ['Participants'] : []),
    'History',
    ...(canSetup || canFinish || canAnnounce || canCorrect ? ['Controls'] : []),
  ]
  const active = tabs.includes(tab) ? tab : 'Desk'
  const remainingCount = players.length + skipped.length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-400">
            {s.mode === 'ipl2027' ? 'IPL 2027' : 'Custom Mock Auction'}
          </span>
          <span
            className={
              'rounded-full px-3 py-1 text-xs font-bold ' +
              (stage === 'live' && !s.paused
                ? 'bg-emerald-500/10 text-status-success'
                : 'bg-orange-500/10 text-status-warning')
            }
          >
            {stage === 'ready'
              ? 'Lobby'
              : stage === 'completed'
                ? 'Completed'
                : s.paused
                  ? 'Paused'
                  : 'Live'}
          </span>
          {s.recallRound && <span className="text-xs text-status-warning">Final recall round</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={() => void toggleSound()}>
            {sound ? <Volume2 size={15} /> : <VolumeX size={15} />} Sound {sound ? 'on' : 'off'}
          </button>
          <a
            className={button}
            href={'/rooms?room=' + snapshot.room!.id + '&projector=1'}
            target="_blank"
            rel="noreferrer"
          >
            <Maximize size={15} /> Projector
          </a>
          <button className={button} onClick={exportResults}>
            <Download size={15} /> Results
          </button>
        </div>
      </div>
      {s.announcement && (
        <div role="status" className="rounded-xl border border-blue-500/50 bg-blue-500/10 p-3">
          <strong>Announcement</strong>
          <p className="break-words text-sm">{s.announcement.message}</p>
          <p className="text-xs text-ink-400">{clockText(s.announcement.at)}</p>
        </div>
      )}
      <nav
        aria-label="Auction Navigation"
        className="sticky top-16 z-20 flex flex-wrap gap-1 rounded-xl border border-navy-700 bg-navy-900/95 p-2 backdrop-blur"
      >
        {tabs.map((t) => (
          <button
            className="auction-tab"
            key={t}
            aria-pressed={active === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {active === 'Lobby' && (
        <div className="space-y-4">
          <section className={panel + ' space-y-4'}>
            <div>
              <h2 className="text-xl font-bold">Auction Lobby</h2>
              <p className="text-sm text-ink-400">
                {snapshot.room?.scheduled_at
                  ? 'Scheduled: ' + clockText(snapshot.room.scheduled_at)
                  : 'Assign participants and review team readiness.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Metric label="Teams" value={Object.keys(teams).length} />
              <Metric
                label="Player Pool"
                value={
                  players.length + sold.length + unsold.length + skipped.length + (s.lot ? 1 : 0)
                }
              />
              <Metric
                label="Ready Teams"
                value={(s.readyTeams ?? []).length + '/' + Object.keys(teams).length}
              />
              <Metric label="Timer" value={(s.duration ?? 120) + ' sec'} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {Object.entries(teams).map(([t, v]) => (
                <button
                  key={t}
                  className="interactive-card flex items-center gap-2 rounded-lg border border-navy-700 p-3 text-left"
                  onClick={() => {
                    setSelectedTeam(t)
                    setTab('Teams')
                  }}
                >
                  <TeamMark name={t} color={v.color} logo={v.logo_url} />
                  <span className="grow text-sm font-semibold">
                    {t}
                    <span
                      className={
                        'block text-xs ' +
                        (s.readyTeams?.includes(t) ? 'text-status-success' : 'text-ink-400')
                      }
                    >
                      {s.readyTeams?.includes(t) ? 'Ready' : 'Not ready'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {stage === 'ready' &&
              myTeam &&
              (canBid ||
                hasPermission(snapshot, 'team_delegate') ||
                hasPermission(snapshot, 'team_staff')) && (
                <button
                  className={primary}
                  disabled={busy}
                  onClick={() => void act('ready', { ready: !s.readyTeams?.includes(myTeam) })}
                >
                  {s.readyTeams?.includes(myTeam) ? 'Mark not ready' : 'Mark my team ready'}
                </button>
              )}
            {stage === 'ready' && canConduct && (
              <ConfirmAction
                className={primary}
                label={
                  <>
                    <Play size={16} /> Start auction
                  </>
                }
                title="Start Live Auction?"
                description="Rules and team budgets will be locked. You can start even if a team has not marked itself ready."
                disabled={busy}
                run={async () => {
                  const ok = await act('start', {})
                  if (ok) setTab('Desk')
                  return ok
                }}
              />
            )}
            {stage === 'ready' && canSetup && (
              <div className="flex flex-wrap items-end gap-2 border-t border-navy-700 pt-3">
                <button className={button} disabled={busy} onClick={() => setEditingSetup(true)}>
                  Edit Setup
                </button>
                <label className="text-xs text-ink-400">
                  Reusable Setup Template
                  <input
                    className={field + ' block'}
                    placeholder="Template name"
                    value={templateName}
                    onChange={(e) => {
                      setTemplateName(e.target.value)
                      setSavedTemplate(false)
                    }}
                    maxLength={100}
                  />
                </label>
                <button
                  className={button}
                  disabled={!templateName.trim() || busy || savedTemplate}
                  onClick={async () => {
                    try {
                      await saveAuctionTemplate(snapshot.room!.id, templateName)
                      setSavedTemplate(true)
                    } catch (e) {
                      fail(String(e))
                    }
                  }}
                >
                  {savedTemplate ? 'Saved ✓' : 'Save template'}
                </button>
              </div>
            )}
          </section>
          {canParticipants && (
            <Participants snapshot={snapshot} state={s} act={act} busy={busy} fail={fail} />
          )}
        </div>
      )}
      {active === 'Desk' && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="Sold" value={sold.length} color="text-status-success" />
            <Metric label="Unsold" value={unsold.length} color="text-status-warning" />
            <Metric label="Available / Deferred" value={remainingCount} />
            <Metric label="Teams" value={Object.keys(teams).length} />
          </div>
          {myTeam && (
            <section className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-500/40 bg-blue-500/5 p-3">
              <TeamMark name={myTeam} color={teams[myTeam]?.color} logo={teams[myTeam]?.logo_url} />
              <div className="grow">
                <p className="text-sm font-bold">{myTeam} · Your team</p>
                <p className="text-xs text-ink-400">
                  {squadOf(s, myTeam).length}/{s.maxSquad ?? 25} players · Maximum bid{' '}
                  {formatMoney(max, unit)}
                </p>
              </div>
              <strong className="text-xl text-status-success">
                {formatMoney(teams[myTeam]?.purse ?? 0, unit)}
              </strong>
              <button className={button} onClick={() => setTab('My team')}>
                My Team Workspace
              </button>
            </section>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section className={panel + ' space-y-4'}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink-400">
                  Current Nomination
                </h2>
                {s.lot && (
                  <span className="rounded-lg bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400">
                    {s.lot.set || 'General'}
                  </span>
                )}
              </div>
              {s.lot ? (
                <>
                  <div className="flex items-center gap-4">
                    <PlayerAvatar player={s.lot} size="h-24 w-24" />
                    <div className="min-w-0">
                      <h3 className="break-words text-2xl font-black sm:text-3xl">{s.lot.name}</h3>
                      <p className="text-sm text-ink-400">
                        {[
                          s.lot.role,
                          overseasModeOf(s) !== 'disabled' ? s.lot.country : undefined,
                          s.lot.club,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p className="mt-1 text-sm">Base {formatMoney(s.lot.base ?? 0, unit)}</p>
                    </div>
                  </div>
                  <Timer state={s} remaining={remaining} />
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase text-ink-400">
                        {s.leader ? 'Highest bid' : 'Opening price'}
                      </p>
                      <p className="mt-1 text-4xl font-black tabular-nums text-orange-400">
                        {formatMoney(s.bid || s.lot.base || 0, unit)}
                      </p>
                    </div>
                    {s.leader ? (
                      <div className="flex items-center gap-2">
                        <TeamMark
                          name={s.leader}
                          color={teams[s.leader]?.color}
                          logo={teams[s.leader]?.logo_url}
                        />
                        <div>
                          <p className="text-xs text-ink-400">Leading team</p>
                          <p className="font-bold">{s.leader}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-ink-400">Awaiting opening bid</p>
                    )}
                  </div>
                  {canBid && (
                    <div className="space-y-2 rounded-xl border border-blue-500/40 bg-blue-500/5 p-3">
                      {restriction ? (
                        <p className="font-semibold text-status-warning">{restriction}</p>
                      ) : (
                        <>
                          <p className="text-xs text-ink-400">
                            Next valid bid · {formatMoney(minimum, unit)}
                          </p>
                          {watched?.target && minimum > watched.target ? (
                            <ConfirmAction
                              className={primary + ' w-full'}
                              label={'Bid ' + formatMoney(minimum, unit)}
                              title="Above Your Target Price"
                              description={
                                'Your private target is ' +
                                formatMoney(watched.target, unit) +
                                '. Place this official bid anyway?'
                              }
                              disabled={busy}
                              run={() => act('bid', { amount: minimum })}
                            />
                          ) : (
                            <button
                              className={primary + ' w-full py-3 text-lg'}
                              disabled={busy}
                              onClick={() => void act('bid', { amount: minimum })}
                            >
                              Bid {formatMoney(minimum, unit)}
                            </button>
                          )}
                          <div className="flex flex-wrap gap-2">
                            <input
                              className={field + ' min-w-24 grow'}
                              type="number"
                              min={minimum}
                              max={max}
                              placeholder="Custom bid"
                              aria-label="Custom Bid"
                              value={customBid}
                              onChange={(e) => setCustomBid(e.target.value)}
                            />
                            <ConfirmAction
                              className={button}
                              label="Place Bid"
                              title="Confirm Custom Bid"
                              description={
                                formatMoney(Number(customBid) || 0, unit) +
                                (watched?.target && Number(customBid) > watched.target
                                  ? ' exceeds your private target price.'
                                  : ' will become your official bid.')
                              }
                              disabled={
                                busy ||
                                !Number.isSafeInteger(+customBid) ||
                                +customBid < minimum ||
                                +customBid > max
                              }
                              run={async () => {
                                const ok = await act('bid', { amount: +customBid })
                                if (ok) setCustomBid('')
                                return ok
                              }}
                            />
                            <button
                              className={button}
                              disabled={busy}
                              onClick={() =>
                                void act('pass', { pass: !s.passed?.includes(myTeam) })
                              }
                            >
                              {s.passed?.includes(myTeam) ? 'Undo pass' : 'Not interested'}
                            </button>
                          </div>
                        </>
                      )}
                      {watched?.target ? (
                        <p className="text-xs text-ink-400">
                          Private target: {formatMoney(watched.target, unit)}
                        </p>
                      ) : null}
                    </div>
                  )}
                  {myTeam && !canBid && (
                    <p className="text-sm text-ink-400">
                      Bidding power is delegated to another team member. Suggest bids in My team →
                      Discussion.
                    </p>
                  )}
                  {canConduct && (
                    <div className="flex flex-wrap gap-2">
                      <ConfirmAction
                        className={success}
                        label="Declare Sold"
                        title="Close This Lot as Sold?"
                        description="The current leading team will purchase the player and its purse will be debited."
                        disabled={busy || !s.leader}
                        run={() => act('sold', {})}
                      />
                      <ConfirmAction
                        className={button}
                        label="Declare Unsold"
                        title="Close This Lot as Unsold?"
                        description="The player will enter the unsold list and may be recalled at the end."
                        disabled={busy || !!s.leader}
                        run={() => act('unsold', {})}
                      />
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() => void act(s.paused ? 'resume' : 'pause', {})}
                      >
                        {s.paused ? <Play size={15} /> : <Pause size={15} />}{' '}
                        {s.paused ? 'Resume' : 'Pause'}
                      </button>
                    </div>
                  )}
                  {canCorrect && (
                    <div className="flex flex-wrap gap-2">
                      <ConfirmAction
                        className={danger}
                        label="Undo Latest Bid"
                        title="Undo Latest Bid?"
                        description="Pause first. The previous accepted bid will become current and the correction will be logged."
                        reason
                        disabled={busy || !s.paused || !s.lotBids?.length}
                        run={(reason) => act('undo_bid', { reason })}
                      />
                      <ConfirmAction
                        className={danger}
                        label="Cancel Lot"
                        title="Return Player to Queue?"
                        description="Pause first. All bids on this lot are cancelled, and the player returns to the front of the queue."
                        reason
                        disabled={busy || !s.paused}
                        run={(reason) => act('cancel_lot', { reason })}
                      />
                    </div>
                  )}
                </>
              ) : (
                <div key={s.lastResult?.player ?? "waiting"} data-result={s.lastResult?.status} className="auction-result rounded-xl border border-dashed border-navy-700 bg-navy-950 p-7 text-center">
                  <Gavel className="mx-auto mb-2 text-blue-400" size={38} />
                  {s.lastResult ? (
                    <>
                      <p
                        className={
                          'text-3xl font-black uppercase ' +
                          (s.lastResult.status === 'sold'
                            ? 'text-status-success'
                            : 'text-status-warning')
                        }
                      >
                        {s.lastResult.status}
                      </p>
                      <p className="mt-2 font-bold">
                        {s.lastResult.player}
                        {s.lastResult.team ? ' · ' + s.lastResult.team : ''}
                      </p>
                      {s.lastResult.amount ? (
                        <p className="text-xl font-semibold">
                          {formatMoney(s.lastResult.amount, unit)}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <h3 className="text-xl font-bold">
                      {stage === 'completed'
                        ? 'Auction complete'
                        : stage === 'ready'
                          ? 'Waiting for auction start'
                          : 'Ready for next nomination'}
                    </h3>
                  )}
                </div>
              )}
              {!s.lot && stage === 'live' && (
                <div className="flex flex-wrap gap-2">
                  {canConduct && (
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => void act(s.paused ? 'resume' : 'pause', {})}
                    >
                      {s.paused ? 'Resume auction' : 'Pause auction'}
                    </button>
                  )}
                  {canCorrect && (
                    <ConfirmAction
                      className={danger}
                      label="Reverse Last Sale"
                      title="Reverse Latest Sale?"
                      description="Only the latest sale before the next nomination can be reversed. The buyer is refunded and the player returns to the queue."
                      reason
                      disabled={busy || !s.paused || !s.lastSale}
                      run={(reason) => act('undo_sale', { reason })}
                    />
                  )}
                </div>
              )}
            </section>
            <section className={panel + ' space-y-3'}>
              <div className="flex justify-between items-center">
                <h2 className="font-bold">Auction Queue</h2>
                <button className={button} onClick={() => setTab('Player sets')}>
                  Full List
                </button>
              </div>
              <select
                className={field + ' w-full'}
                aria-label="Current Player Set"
                value={activeSet}
                onChange={(e) => setSetFilter(e.target.value)}
              >
                <option value="">No Active Sets</option>
                {sets.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              {next ? (
                <div className="rounded-xl border border-blue-500/40 bg-blue-500/5 p-3">
                  <p className="text-xs font-semibold uppercase text-blue-400">Up next</p>
                  <p className="text-lg font-bold">{next.name}</p>
                  <p className="text-sm text-ink-400">
                    {next.role} · {formatMoney(next.base ?? 0, unit)}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-ink-400">No remaining players in this round.</p>
              )}
              {canConduct && (
                <>
                  <button
                    className={primary + ' w-full'}
                    disabled={busy || stage !== 'live' || !!s.lot || !!s.paused || !next}
                    onClick={() => void act('nominate', { name: next?.name })}
                  >
                    <Gavel size={16} /> Nominate Next Player
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className={button}
                      disabled={
                        busy ||
                        stage !== 'live' ||
                        !!s.lot ||
                        !next ||
                        s.recallRound ||
                        s.recallEnabled === false
                      }
                      onClick={() => void act('skip_player', { name: next?.name })}
                    >
                      Defer Player
                    </button>
                    <ConfirmAction
                      label="Defer Set"
                      title="Defer This Whole Set?"
                      description="These players can be recalled only at the end of round one."
                      disabled={
                        busy ||
                        stage !== 'live' ||
                        !!s.lot ||
                        !activeSet ||
                        s.recallRound ||
                        s.recallEnabled === false
                      }
                      run={() => act('skip_set', { set: activeSet })}
                    />
                  </div>
                </>
              )}
              <div className="max-h-52 divide-y divide-navy-700 overflow-auto">
                {players
                  .filter((p) => (p.set || 'General') === activeSet)
                  .slice(1, 7)
                  .map((p) => (
                    <div key={p.name} className="flex justify-between gap-2 py-2 text-sm">
                      <span>{p.name}</span>
                      <span className="text-ink-400 whitespace-nowrap">
                        {formatMoney(p.base ?? 0, unit)}
                      </span>
                    </div>
                  ))}
              </div>
              {canConduct && (
                <>
                  <ConfirmAction
                    className={button + ' w-full'}
                    label="Start Final Recall Round"
                    title="Recall Deferred and Unsold Players?"
                    description="This is available only after the first-round queue is empty."
                    disabled={
                      busy ||
                      stage !== 'live' ||
                      !!s.lot ||
                      players.length > 0 ||
                      (!unsold.length && !skipped.length) ||
                      s.recallRound ||
                      s.recallEnabled === false
                    }
                    run={() => act('recall', {})}
                  />
                  {s.lot && (
                    <div className="flex gap-2">
                      <input
                        className={field + ' w-24'}
                        aria-label="Extra Seconds"
                        type="number"
                        min={1}
                        max={120}
                        value={extra}
                        onChange={(e) => setExtra(+e.target.value)}
                      />
                      <button
                        className={button + ' grow'}
                        disabled={busy || extra < 1 || extra > 120}
                        onClick={() => void act('extend', { seconds: extra })}
                      >
                        Extend Timer
                      </button>
                    </div>
                  )}
                </>
              )}
              <p className="text-xs text-ink-400">
                {skipped.length} deferred · {unsold.length} unsold · {s.passed?.length ?? 0} teams
                passed current lot
              </p>
              {canAnnounce && (
                <div className="border-t border-navy-700 pt-3">
                  <label className="text-xs text-ink-400">
                    Room Announcement
                    <textarea
                      className={field + ' mt-1 w-full'}
                      value={announcement}
                      maxLength={500}
                      rows={2}
                      onChange={(e) => setAnnouncement(e.target.value)}
                    />
                  </label>
                  <button
                    className={button + ' w-full'}
                    disabled={busy || !announcement.trim()}
                    onClick={async () => {
                      if (await act('announce', { message: announcement })) setAnnouncement('')
                    }}
                  >
                    Broadcast
                  </button>
                </div>
              )}
            </section>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(teams).map(([t, v]) => (
              <button
                key={t}
                className={
                  'interactive-card rounded-xl border bg-navy-900 p-3 text-left ' +
                  (s.leader === t ? 'border-blue-500 ring-1 ring-blue-500/50' : 'border-navy-700')
                }
                onClick={() => {
                  setSelectedTeam(t)
                  setTab('Teams')
                }}
              >
                <div className="flex items-center gap-2">
                  <TeamMark name={t} color={v.color} logo={v.logo_url} />
                  <strong className="truncate">{t}</strong>
                </div>
                <p className="mt-2 text-lg font-bold text-orange-400">
                  {formatMoney(v.purse, unit)}
                </p>
                <p className="text-xs text-ink-400">
                  Retained {v.retained?.length ?? 0} · Bought{' '}
                  {sold.filter((p) => p.team === t).length}
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  {squadOf(s, t).length}/{s.maxSquad ?? 25} squad
                  {overseasModeOf(s) === 'limited'
                    ? ' · OS ' +
                      squadOf(s, t).filter((p) => p.overseas).length +
                      '/' +
                      s.maxOverseas
                    : ''}
                </p>
              </button>
            ))}
          </div>
        </>
      )}
      {active === 'Player sets' && (
        <PlayerPool
          state={s}
          snapshot={snapshot}
          act={act}
          busy={busy}
          onNominate={() => setTab('Desk')}
        />
      )}
      {active === 'Teams' && (
        <TeamsOverview state={s} selected={selectedTeam} onSelect={setSelectedTeam} />
      )}
      {active === 'My team' && (
        <TeamWorkspace
          snapshot={snapshot}
          state={s}
          act={act}
          teamAct={teamAct}
          busy={busy}
          remaining={remaining}
        />
      )}
      {active === 'Participants' && (
        <Participants snapshot={snapshot} state={s} act={act} busy={busy} fail={fail} />
      )}
      {active === 'History' && <AuctionHistory state={s} />}
      {active === 'Controls' && (
        <section className={panel + ' space-y-4'}>
          <h2 className="flex gap-2 items-center text-lg font-bold">
            <Activity size={20} /> Auction Controls
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Min Squad" value={s.minSquad ?? 0} />
            <Metric label="Max Squad" value={s.maxSquad ?? 25} />
            <Metric
              label="Overseas"
              value={
                overseasModeOf(s) === 'disabled'
                  ? 'Off'
                  : overseasModeOf(s) === 'limited'
                    ? (s.maxOverseas ?? 8)
                    : overseasModeOf(s)
              }
            />
            <Metric label="Currency" value={unit} />
          </div>
          {canSetup && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm text-ink-400">
                Timer for Future Lots
                <input
                  className={field + ' block'}
                  type="number"
                  min={10}
                  max={600}
                  value={timerSetting}
                  onChange={(e) => setTimerSetting(+e.target.value)}
                />
              </label>
              <label className="flex items-center gap-2 p-2 text-sm">
                <input
                  type="checkbox"
                  checked={reset}
                  onChange={(e) => setReset(e.target.checked)}
                />{' '}
                Reset After Bid
              </label>
              <button
                className={primary}
                disabled={busy || !!s.lot || stage === 'completed'}
                onClick={() =>
                  void act('timer_settings', { duration: timerSetting, resetTimer: reset })
                }
              >
                Save Timer
              </button>
            </div>
          )}
          {canAnnounce && (
            <div className="flex gap-2">
              <input
                className={field + ' grow'}
                placeholder="Announcement to all participants"
                value={announcement}
                maxLength={500}
                onChange={(e) => setAnnouncement(e.target.value)}
              />
              <button
                className={button}
                disabled={busy || !announcement.trim()}
                onClick={async () => {
                  if (await act('announce', { message: announcement })) setAnnouncement('')
                }}
              >
                Send
              </button>
            </div>
          )}
          {canFinish && stage === 'live' && (
            <div className="rounded-lg border border-red-500/30 p-3">
              <p className="text-sm text-ink-400">
                Finalise after settling the current lot. Unfilled minimum squads and remaining
                queues require explicit confirmation.
              </p>
              <ConfirmAction
                label="Finalise Auction"
                title="Finalise and Lock Auction?"
                description="This will end bidding permanently, including any remaining queue or incomplete squads. Export the final results from the main toolbar."
                className={danger + ' mt-2'}
                disabled={busy || !!s.lot}
                run={() => act('finish', { confirmIncomplete: true })}
              />
            </div>
          )}
          {savedTemplate && <Notice>Setup template saved.</Notice>}
        </section>
      )}
    </div>
  )
}
