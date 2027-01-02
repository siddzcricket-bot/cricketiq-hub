'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { ArrowRight, Copy, Gavel, LogIn, Radio, RefreshCw, Users } from 'lucide-react'
import {
  createRoom,
  joinRoom,
  readRoom,
  changeRoom,
  changeTeam,
  listRooms,
} from '@/features/rooms/actions'
import {
  type RoomSnapshot,
  type RoomSummary,
  type RoomAction,
  clockText,
} from '@/features/rooms/auction'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import AuctionDesk from './auction-desk'
import AuctionRoomChat from '@/components/auction/room-chat'
import TournamentDesk from './tournament-desk'
import { field, button, primary, panel, Notice } from '@/components/auction/ui'

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
const roomPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function Rooms({
  initialKind,
  initialRoom = '',
  initialCode = '',
  projector = false,
}: {
  initialKind?: 'auction' | 'tournament'
  initialRoom?: string
  initialCode?: string
  projector?: boolean
}) {
  const [id, setId] = useState('')
  const [join, setJoin] = useState(initialCode)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<string>(initialKind ?? 'auction')
  const [visibility, setVisibility] = useState('public')
  const [schedule, setSchedule] = useState('')
  const [inviteHours, setInviteHours] = useState(168)
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [connection, setConnection] = useState('Connecting')
  const [recent, setRecent] = useState<RoomSummary[]>([])
  const [copied, setCopied] = useState(false)
  // A read sequence prevents a delayed response overwriting a newer room snapshot.
  const currentId = useRef('')
  const latest = useRef<RoomSnapshot | null>(null)
  const readCounter = useRef(0)
  const busyRef = useRef(false)
  const browser = useRef<ReturnType<typeof createBrowserSupabase> | null>(null)
  const refresh = useCallback(
    async (roomId: string) => {
      if (!roomId || currentId.current !== roomId) return false
      const seq = ++readCounter.current
      try {
        // Realtime triggers immediate reads; the same protected RPC is also used
        // for polling and server-action fallback on an unstable connection.
        let next: RoomSnapshot
        if (browser.current) {
          const { data, error } = await browser.current.rpc('read_cricket_room_v2', {
            p_id: roomId,
          })
          if (error) throw Error(error.message)
          next = data as RoomSnapshot
        } else next = await readRoom(roomId)
        if (currentId.current !== roomId || seq !== readCounter.current) return false
        if (
          latest.current?.room &&
          next.room &&
          Number(next.room.version) < Number(latest.current.room.version)
        )
          return false
        if (initialKind && next.room && next.room.kind !== initialKind) {
          setError('This room belongs to a different game.')
          setSnapshot(null)
          setId('')
          currentId.current = ''
          if (!projector) window.history.replaceState(null, '', '/rooms?kind=' + initialKind)
          return false
        }
        latest.current = next
        setSnapshot(next)
        return true
      } catch (e) {
        if (currentId.current === roomId && seq === readCounter.current) {
          const message = errorText(e)
          setError(message)
          if (/private room|access denied|room not found/i.test(message)) {
            latest.current = null
            setSnapshot(null)
          }
        }
        return false
      }
    },
    [initialKind, projector],
  )
  const enter = useCallback(
    (roomId: string) => {
      currentId.current = roomId
      latest.current = null
      setSnapshot(null)
      setId(roomId)
      setError('')
      setConnection('Connecting')
      if (!projector) {
        try {
          localStorage.setItem('cricketiq-current-room', roomId)
          window.history.replaceState(
            null,
            '',
            '/rooms?' + (initialKind ? 'kind=' + initialKind + '&' : '') + 'room=' + roomId,
          )
        } catch {
          /* Storage is optional. */
        }
      }
      void refresh(roomId)
    },
    [projector, refresh, initialKind],
  )
  const joinByCode = useCallback(
    async (code: string) => {
      if (!code.trim() || busyRef.current) return
      busyRef.current = true
      setBusy(true)
      setError('')
      try {
        if (initialKind === 'tournament') {
          if (!roomPattern.test(code.trim())) throw Error('Enter the full tournament room ID.')
          enter(code.trim())
          return
        }
        const result = await joinRoom(code.trim())
        enter(result.id)
      } catch (e) {
        setError(errorText(e))
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [enter, initialKind],
  )
  useEffect(() => {
    let active = true
    try {
      browser.current = createBrowserSupabase()
    } catch {
      /* Server action fallback. */
    }
    const timer = setTimeout(() => {
      if (!active) return
      if (initialRoom && roomPattern.test(initialRoom)) enter(initialRoom)
      else if (initialCode) void joinByCode(initialCode)
      else if (!projector && !initialKind) {
        try {
          const stored = localStorage.getItem('cricketiq-current-room')
          if (stored && roomPattern.test(stored)) enter(stored)
        } catch {
          /* Browser storage may be disabled. */
        }
      }
      void listRooms()
        .then((data) => {
          if (active) setRecent(data.filter((r) => !initialKind || r.kind === initialKind))
        })
        .catch(() => {})
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [initialRoom, initialCode, projector, enter, joinByCode, initialKind])
  useEffect(() => {
    if (!id) return
    const client = browser.current
    let debounce: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      clearTimeout(debounce)
      debounce = setTimeout(() => void refresh(id), 120)
    }
    // Realtime is a notification to refresh authorized data; polling covers missed events.
    const channel = client
      ?.channel('cricket-room-' + id)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cricket_rooms', filter: 'id=eq.' + id },
        update,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cricket_room_members', filter: 'room_id=eq.' + id },
        update,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cricket_room_requests',
          filter: 'room_id=eq.' + id,
        },
        update,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cricket_team_workspaces',
          filter: 'room_id=eq.' + id,
        },
        update,
      )
      .subscribe((status) =>
        setConnection(status === 'SUBSCRIBED' ? 'Realtime connected' : 'Refresh fallback'),
      )
    // RLS and deployment settings may prevent a realtime notification. The
    // fallback also detects revocations, request approval and reconnections.
    const poll = setInterval(() => void refresh(id), 2500)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh(id)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(debounce)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      if (channel) void client?.removeChannel(channel)
    }
  }, [id, refresh])
  const act: RoomAction = useCallback(
    async (action, p) => {
      const s = latest.current,
        roomId = currentId.current
      if (!s?.room || busyRef.current) return false
      busyRef.current = true
      setBusy(true)
      setError('')
      try {
        await changeRoom(roomId, Number(s.room.version), action, p)
        await refresh(roomId)
        return true
      } catch (e) {
        await refresh(roomId)
        if (
          action === 'expire' &&
          latest.current?.room &&
          Number(latest.current.room.version) > Number(s.room.version)
        )
          return true
        if (currentId.current === roomId) setError(errorText(e))
        return false
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [refresh],
  )
  const teamAct: RoomAction = useCallback(
    async (action, p) => {
      const s = latest.current,
        roomId = currentId.current
      if (!s?.member?.team || busyRef.current) return false
      busyRef.current = true
      setBusy(true)
      setError('')
      try {
        await changeTeam(roomId, Number(s.workspace?.version ?? 0), action, p)
        await refresh(roomId)
        return true
      } catch (e) {
        if (currentId.current === roomId) setError(errorText(e))
        await refresh(roomId)
        return false
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [refresh],
  )
  function leave() {
    currentId.current = ''
    latest.current = null
    setId('')
    setSnapshot(null)
    setError('')
    setJoin('')
    try {
      localStorage.removeItem('cricketiq-current-room')
      window.history.replaceState(null, '', initialKind ? '/rooms?kind=' + initialKind : '/rooms')
    } catch {}
    void listRooms()
      .then(setRecent)
      .catch(() => {})
  }
  async function copyRoom() {
    try {
      await navigator.clipboard.writeText(
        window.location.origin + '/rooms?kind=' + (snapshot?.room?.kind ?? kind) + '&room=' + id,
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Unable to copy room link.')
    }
  }
  if (!id)
    return (
      <div className="space-y-5">
        {error && (
          <Notice error>
            {error}
            {/sign in|active account/i.test(error) && (
              <a
                className="ml-2 font-bold cricket-inline-action"
                href={
                  '/login?next=' +
                  encodeURIComponent(
                    '/rooms?' +
                      new URLSearchParams({
                        ...(initialKind && { kind: initialKind }),
                        ...(join.trim() && { code: join.trim() }),
                      }),
                  )
                }
              >
                Sign in and return to rooms
              </a>
            )}
          </Notice>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <form
            className={panel + ' space-y-4'}
            onSubmit={async (e) => {
              e.preventDefault()
              if (busyRef.current) return
              busyRef.current = true
              setBusy(true)
              setError('')
              try {
                const rid = await createRoom(
                  kind,
                  name,
                  kind === 'tournament' ? 'public' : visibility,
                  schedule ? new Date(schedule).toISOString() : null,
                  inviteHours,
                )
                enter(rid)
              } catch (err) {
                setError(errorText(err))
              } finally {
                busyRef.current = false
                setBusy(false)
              }
            }}
          >
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Gavel size={22} className="text-blue-400" /> Host a Room
            </h2>
            <label className="block text-sm text-ink-400">
              Room Name
              <input
                required
                maxLength={100}
                placeholder={
                  kind === 'tournament' ? 'e.g. Weekend League' : 'e.g. Premier League Auction'
                }
                className={field + ' mt-1 block w-full'}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {!initialKind && (
              <label className="block text-sm text-ink-400">
                Room Type
                <select
                  className={field + ' mt-1 block w-full'}
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option value="auction">Auction</option>
                  <option value="tournament">Tournament</option>
                </select>
              </label>
            )}
            {kind === 'auction' && (
              <>
                <label className="block text-sm text-ink-400">
                  Visibility
                  <select
                    className={field + ' mt-1 block w-full'}
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                  >
                    <option value="public">Public · Spectators Can Watch</option>
                    <option value="private">Private · Approved Participants Only</option>
                  </select>
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-sm text-ink-400">
                    Scheduled Start (Optional)
                    <input
                      type="datetime-local"
                      className={field + ' mt-1 block w-full'}
                      value={schedule}
                      onChange={(e) => setSchedule(e.target.value)}
                    />
                  </label>
                  <label className="text-sm text-ink-400">
                    Invitation Expiry (Hours)
                    <input
                      type="number"
                      min={1}
                      max={720}
                      className={field + ' mt-1 block w-full'}
                      value={inviteHours}
                      onChange={(e) => setInviteHours(+e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}
            <button className={primary + ' w-full'} disabled={busy || !name.trim()} type="submit">
              Create Room <ArrowRight size={16} />
            </button>
          </form>
          <form
            id="join"
            className={panel + ' scroll-mt-24 space-y-4'}
            onSubmit={(e) => {
              e.preventDefault()
              void joinByCode(join)
            }}
          >
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Users size={22} className="text-blue-400" />{' '}
              {kind === 'tournament' ? 'Follow a Tournament' : 'Join or Watch an Auction'}
            </h2>
            <p className="text-sm text-ink-400">
              {kind === 'tournament'
                ? 'Enter the tournament room ID shared by the host.'
                : 'Enter the auctioneer’s invitation code or a public room ID.'}
            </p>
            <label className="block text-sm text-ink-400">
              {initialKind === 'tournament' ? 'Tournament Room ID' : 'Invitation Code or Room ID'}
              <input
                required
                className={field + ' mt-1 block w-full'}
                placeholder="Enter room code"
                value={join}
                onChange={(e) => setJoin(e.target.value)}
              />
            </label>
            <button type="submit" className={primary + ' w-full'} disabled={busy || !join.trim()}>
              <LogIn size={16} /> Join Room
            </button>
          </form>
        </div>
        {recent.length > 0 && (
          <section className={panel + ' space-y-3'}>
            <h2 className="font-bold">Your Recent Rooms</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((r) => (
                <button
                  key={r.id}
                  className="interactive-card flex items-center justify-between rounded-xl border border-navy-700 bg-navy-950 p-4 text-left"
                  onClick={() => enter(r.id)}
                >
                  <div>
                    <p className="font-bold">{r.name}</p>
                    <p className="text-xs capitalize text-ink-400">
                      {r.kind} · {r.host ? 'Host' : 'Participant'} · {r.stage}
                    </p>
                  </div>
                  <ArrowRight size={16} className="text-blue-400" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  return (
    <div className="space-y-4">
      {!projector && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className={button} onClick={leave}>
            ← All Rooms
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-ink-400">
              <Radio
                size={14}
                className={
                  connection === 'Realtime connected'
                    ? 'text-status-success'
                    : 'text-status-warning'
                }
              />
              {connection}
            </span>
            <button className={button} onClick={() => void refresh(id)}>
              <RefreshCw size={14} /> Refresh
            </button>
            {snapshot?.room?.visibility === 'public' && (
              <button className={button} onClick={() => void copyRoom()}>
                <Copy size={14} />
                {copied ? 'Copied!' : 'Copy watch link'}
              </button>
            )}
          </div>
        </div>
      )}
      {error && <Notice error>{error}</Notice>}
      {!snapshot && !error && (
        <div className={panel + ' animate-pulse space-y-3'}>
          <div className="h-8 w-2/3 rounded bg-navy-700" />
          <div className="h-36 rounded bg-navy-800" />
        </div>
      )}
      {snapshot?.pending && (
        <section className={panel + ' py-12 text-center'}>
          <Users className="mx-auto mb-3 text-blue-400" size={40} />
          <h2 className="text-2xl font-bold">
            {snapshot.requestStatus === 'rejected' ? 'Request declined' : 'Waiting for approval'}
          </h2>
          <p className="mt-2 text-sm text-ink-400">
            {snapshot.requestStatus === 'rejected'
              ? 'Ask the host about access.'
              : 'The auctioneer will assign your role and team. This screen updates automatically.'}
          </p>
        </section>
      )}
      {snapshot?.room && (
        <>
          {!projector && (
            <header className="rounded-2xl border border-navy-700 bg-navy-900 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold sm:text-3xl">{snapshot.room.name}</h2>
                  <p className="text-sm capitalize text-ink-400">
                    {snapshot.host
                      ? snapshot.room.kind === 'tournament'
                        ? 'Tournament Host'
                        : 'Auctioneer / Host'
                      : snapshot.member?.role.replaceAll('-', ' ') || 'Spectator'}{' '}
                    {snapshot.member?.team ? ' · ' + snapshot.member.team : ''} ·{' '}
                    {snapshot.room.visibility}
                  </p>
                </div>
                {snapshot.room.scheduled_at && (
                  <span className="rounded-lg bg-navy-800 p-2 text-xs text-ink-400">
                    Scheduled: {clockText(snapshot.room.scheduled_at)}
                  </span>
                )}
              </div>
              {snapshot.userId &&
                !snapshot.member &&
                !snapshot.host &&
                snapshot.room.kind === 'auction' &&
                snapshot.requestStatus !== 'pending' &&
                snapshot.requestStatus !== 'rejected' && (
                  <button
                    className={button + ' mt-3'}
                    disabled={busy}
                    onClick={() => void joinByCode(id)}
                  >
                    Request Participant Access
                  </button>
                )}
              {snapshot.requestStatus === 'pending' && !snapshot.member && (
                <p className="mt-2 text-sm text-status-warning">
                  Your participation request is pending.
                </p>
              )}
            </header>
          )}
          {snapshot.room.kind === 'auction' ? (
            <>
              {!projector && (snapshot.host || snapshot.member) && (
                <AuctionRoomChat key={id} scope="manual" roomId={id} />
              )}
              <AuctionDesk
                key={id}
                snapshot={snapshot}
                busy={busy}
                act={act}
                teamAct={teamAct}
                fail={setError}
                projector={projector}
              />
            </>
          ) : (
            <TournamentDesk
              state={snapshot.room.state as Parameters<typeof TournamentDesk>[0]['state']}
              host={!!snapshot.host}
              busy={busy}
              act={act}
              fail={setError}
            />
          )}
        </>
      )}
    </div>
  )
}
