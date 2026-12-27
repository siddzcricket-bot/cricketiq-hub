'use client'

import { useState } from 'react'
import { Copy, ShieldCheck, Users, UserPlus } from 'lucide-react'
import {
  AUCTION_PERMISSIONS,
  TEAM_PERMISSIONS,
  AUCTION_ROLES,
  TEAM_ROLES,
  PERMISSION_LABELS,
  hasPermission,
  type Permission,
  type Member,
  type RoomSnapshot,
  type RoomAction,
  type AuctionState,
  clockText,
} from '@/features/rooms/auction'
import { field, button, primary, panel, danger, ConfirmAction, TeamMark } from './ui'

const roles = [...TEAM_ROLES, ...AUCTION_ROLES, 'spectator'] as const
const roleLabel = (role: string) =>
  role.replaceAll('-', ' ').replace(/\b\w/g, (x) => x.toUpperCase())

// Reclaim is explicitly limited to rights that this participant previously
// transferred. It is not a hidden role-based permission override.
export function ReclaimControls({
  snapshot,
  act,
  busy,
}: {
  snapshot: RoomSnapshot
  act: RoomAction
  busy: boolean
}) {
  const receipts = Object.entries(snapshot.member?.transferred_permissions ?? {}) as [
    Permission,
    string,
  ][]
  if (!receipts.length) return null
  return (
    <section className={panel + ' space-y-2'}>
      <h3 className="font-bold">Your transferred powers</h3>
      <p className="text-xs text-ink-400">
        Reclaim rights from the original recipient. If they transferred a right onward, ask the host
        for recovery.
      </p>
      {receipts.map(([permission, uid]) => (
        <div
          key={permission}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-navy-700 p-2"
        >
          <div className="grow text-sm">
            <strong>{PERMISSION_LABELS[permission]}</strong>
            <p className="text-xs text-ink-400">
              Transferred to{' '}
              {snapshot.roster?.find((m) => m.user_id === uid)?.name ?? 'participant'}
            </p>
          </div>
          <ConfirmAction
            label="Reclaim"
            title="Reclaim transferred power?"
            description="The selected right will return to you and be removed from the original recipient. The change is recorded in activity."
            disabled={busy}
            run={() =>
              act('delegate', { user_id: uid, operation: 'reclaim', permissions: [permission] })
            }
          />
        </div>
      ))}
    </section>
  )
}

export function PermissionEditor({
  snapshot,
  member,
  act,
  busy,
}: {
  snapshot: RoomSnapshot
  member: Member
  act: RoomAction
  busy: boolean
}) {
  const [chosen, setChosen] = useState<Permission[]>([])
  const [operation, setOperation] = useState('grant')
  const sameTeam = member.team !== null && member.team === snapshot.member?.team
  const authority =
    member.team !== null
      ? snapshot.host || (sameTeam && hasPermission(snapshot, 'team_delegate'))
      : snapshot.host || hasPermission(snapshot, 'auction_delegate')
  if (!authority || member.user_id === snapshot.userId || member.role === 'spectator') return null
  const allowed = (member.team ? TEAM_PERMISSIONS : AUCTION_PERMISSIONS).filter(
    (p) => snapshot.host || snapshot.member?.permissions.includes(p),
  )
  const eligible = allowed.filter(
    (p) => operation !== 'transfer' || snapshot.host || !member.permissions.includes(p),
  )
  const validChosen = chosen.filter((p) => eligible.includes(p))
  if (!allowed.length) return null
  return (
    <details className="rounded-lg border border-navy-700 bg-navy-950 p-2">
      <summary className="cursor-pointer text-sm font-semibold text-blue-400">
        Grant, transfer or revoke powers
      </summary>
      <div className="mt-2 space-y-2">
        <div className="grid gap-1 sm:grid-cols-2">
          {allowed.map((p) => (
            <label className="flex items-center gap-2 rounded p-1 text-xs" key={p}>
              <input
                type="checkbox"
                checked={validChosen.includes(p)}
                disabled={!eligible.includes(p)}
                onChange={(e) =>
                  setChosen((old) => (e.target.checked ? [...old, p] : old.filter((x) => x !== p)))
                }
              />
              {PERMISSION_LABELS[p]}{' '}
              {member.permissions.includes(p) && <span className="text-status-success">✓</span>}
            </label>
          ))}
        </div>
        <select
          aria-label="Permission operation"
          className={field + ' w-full'}
          value={operation}
          onChange={(e) => {
            setChosen([])
            setOperation(e.target.value)
          }}
        >
          <option value="grant">Grant — both keep powers</option>
          <option value="transfer">Transfer — recipient takes powers</option>
          <option value="revoke">Revoke selected rights</option>
        </select>
        {operation === 'transfer' && (
          <p className="text-xs text-status-warning">
            {snapshot.host
              ? 'The original host always keeps emergency recovery authority.'
              : 'Your selected rights will be removed from your account and assigned to this member.'}
          </p>
        )}
        <ConfirmAction
          className={operation === 'revoke' ? danger : primary}
          label="Apply permissions"
          title="Change participant permissions?"
          description={
            operation === 'transfer'
              ? 'The selected permissions will be transferred. Check the recipient carefully.'
              : 'This change applies immediately to all connected clients.'
          }
          disabled={busy || !validChosen.length}
          run={async () => {
            const ok = await act('delegate', {
              user_id: member.user_id,
              permissions: validChosen,
              operation,
            })
            if (ok) setChosen([])
            return ok
          }}
        />
      </div>
    </details>
  )
}

export default function Participants({
  snapshot,
  state,
  act,
  busy,
  fail,
}: {
  snapshot: RoomSnapshot
  state: AuctionState
  act: RoomAction
  busy: boolean
  fail: (s: string) => void
}) {
  const [uid, setUid] = useState('')
  const [role, setRole] = useState('owner')
  const [team, setTeam] = useState('')
  const [inviteHours, setInviteHours] = useState(168)
  const [copied, setCopied] = useState(false)
  const canManage = hasPermission(snapshot, 'auction_participants')
  const isHost = !!snapshot.host
  const room = snapshot.room!
  const teamNames = Object.keys(state.teams ?? {})
  const chosenTeam = teamNames.includes(team) ? team : (teamNames[0] ?? '')
  const teamRole = TEAM_ROLES.some((r) => r === role)
  const availableRoles = roles.filter((r) => isHost || !AUCTION_ROLES.some((a) => a === r))
  async function copyInvite() {
    if (!room.join_code) return
    try {
      await navigator.clipboard.writeText(
        new URL('/rooms?code=' + room.join_code, window.location.origin).href,
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      fail('Could not copy link. Copy the room code manually.')
    }
  }
  return (
    <div className="space-y-4">
      <ReclaimControls snapshot={snapshot} act={act} busy={busy} />
      {canManage && (
        <section className={panel + ' space-y-3'}>
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Users size={20} /> Participant lobby
              </h2>
              <p className="text-sm text-ink-400">
                Approve participants and assign roles. A code alone never grants bidding privileges.
              </p>
            </div>
            <span className="rounded-lg bg-blue-500/10 px-3 py-2 text-sm font-semibold text-blue-400">
              {snapshot.requests?.length ?? 0} pending
            </span>
          </div>
          {room.join_code && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-navy-700 bg-navy-950 p-3">
              <div>
                <p className="text-xs text-ink-400">Invitation code</p>
                <strong className="text-2xl font-extrabold tracking-widest">
                  {room.join_code}
                </strong>
                <p className="text-xs text-ink-400">
                  {room.join_expires_at
                    ? 'Expires ' + clockText(room.join_expires_at)
                    : 'No expiry'}
                </p>
              </div>
              <button className={primary} onClick={() => void copyInvite()}>
                <Copy size={15} />
                {copied ? 'Copied!' : 'Copy invite link'}
              </button>
              <label className="text-xs text-ink-400">
                New invite expiry (hours)
                <input
                  type="number"
                  min={1}
                  max={720}
                  className={field + ' block w-32'}
                  value={inviteHours}
                  onChange={(e) => setInviteHours(+e.target.value)}
                />
              </label>
              <ConfirmAction
                label="Renew code"
                title="Renew invitation?"
                description="The old invitation code will stop admitting new participants. Existing members are unaffected."
                disabled={busy}
                run={() => act('renew_invite', { hours: inviteHours })}
              />
            </div>
          )}
          <div className="grid gap-2 md:grid-cols-[1fr_auto]">
            {(snapshot.requests ?? []).map((req) => (
              <div key={req.user_id} className="contents">
                <button
                  type="button"
                  className="rounded-lg border border-navy-700 bg-navy-950 p-3 text-left"
                  onClick={() => setUid(req.user_id)}
                >
                  <span className="font-semibold">{req.name}</span>
                  <p className="text-xs text-ink-400">Requested {clockText(req.created_at)}</p>
                </button>
                <button
                  className={danger}
                  disabled={busy}
                  onClick={() => void act('reject', { user_id: req.user_id })}
                >
                  Reject
                </button>
              </div>
            ))}
          </div>
          <div className="grid gap-2 rounded-xl border border-navy-700 p-3 md:grid-cols-4">
            <label className="text-xs text-ink-400">
              Participant
              <select
                className={field + ' mt-1 block w-full'}
                value={(snapshot.requests ?? []).some((r) => r.user_id === uid) ? uid : ''}
                onChange={(e) => setUid(e.target.value)}
              >
                <option value="">Select request</option>
                {(snapshot.requests ?? []).map((r) => (
                  <option key={r.user_id} value={r.user_id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-400">
              Role
              <select
                className={field + ' mt-1 block w-full'}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
            </label>
            {teamRole && (
              <label className="text-xs text-ink-400">
                Team
                <select
                  className={field + ' mt-1 block w-full'}
                  value={chosenTeam}
                  onChange={(e) => setTeam(e.target.value)}
                >
                  {teamNames.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            )}
            <button
              className={primary + ' self-end'}
              disabled={busy || !uid || (teamRole && !chosenTeam)}
              onClick={async () => {
                if (await act('assign', { user_id: uid, role, team: teamRole ? chosenTeam : null }))
                  setUid('')
              }}
            >
              <UserPlus size={16} /> Assign / approve
            </button>
            <details className="md:col-span-4 text-xs text-ink-400">
              <summary>Assign by user ID (advanced)</summary>
              <input
                className={field + ' mt-2 w-full'}
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                placeholder="Participant UUID"
              />
            </details>
          </div>
        </section>
      )}
      <section className={panel + ' space-y-3'}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck size={20} /> Auction and team staff
        </h2>
        <p className="text-sm text-ink-400">
          Delegation changes permissions, not identity. The original host can always recover auction
          control.
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {(snapshot.roster ?? []).map((m) => (
            <div
              key={m.user_id}
              className="space-y-2 rounded-xl border border-navy-700 bg-navy-950 p-3"
            >
              <div className="flex items-center gap-2">
                <TeamMark
                  name={m.team ?? 'AU'}
                  color={m.team ? state.teams?.[m.team]?.color : undefined}
                  logo={m.team ? state.teams?.[m.team]?.logo_url : undefined}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {m.name ?? 'Participant'}{' '}
                    {m.user_id === snapshot.userId && (
                      <span className="text-xs text-ink-400">(You)</span>
                    )}
                  </p>
                  <p className="text-xs text-ink-400">
                    {roleLabel(m.role)}
                    {m.team ? ' · ' + m.team : ''}
                  </p>
                </div>
                {hasPermission(snapshot, 'auction_participants') &&
                  m.user_id !== snapshot.userId && (
                    <ConfirmAction
                      className={danger}
                      label="Remove"
                      title="Remove participant?"
                      description="They will lose room membership and any delegated privileges. Public rooms remain viewable."
                      disabled={busy}
                      run={() => act('remove', { user_id: m.user_id })}
                    />
                  )}
              </div>
              <div className="flex flex-wrap gap-1">
                {m.permissions.map((p) => (
                  <span key={p} className="rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-400">
                    {PERMISSION_LABELS[p]}
                  </span>
                ))}
                {!m.permissions.length && (
                  <span className="text-xs text-ink-400">View / suggest only</span>
                )}
              </div>
              <PermissionEditor snapshot={snapshot} member={m} act={act} busy={busy} />
              {canManage &&
                m.user_id !== snapshot.userId &&
                (isHost || !AUCTION_ROLES.some((r) => r === m.role)) && (
                  <button
                    className={button}
                    onClick={() => {
                      setUid(m.user_id)
                      setRole(m.role)
                      setTeam(m.team ?? '')
                    }}
                  >
                    Edit assignment
                  </button>
                )}
            </div>
          ))}
        </div>
        {!snapshot.roster?.length && (
          <p className="py-5 text-center text-sm text-ink-400">No staff assigned yet.</p>
        )}
      </section>
    </div>
  )
}
