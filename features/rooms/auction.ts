// Shared auction contracts, eligibility calculations and CSV utilities.
// Prices are integers in the room's chosen unit (rupees, lakh or points).
export const PLAYER_ROLES = ['BATTER', 'BOWLER', 'WICKETKEEPER', 'ALL-ROUNDER'] as const
export const TEAM_ROLES = [
  'owner',
  'co-owner',
  'head-coach',
  'assistant-coach',
  'analyst',
  'manager',
] as const
export const AUCTION_ROLES = ['co-auctioneer', 'auction-staff'] as const
export const TEAM_PERMISSIONS = [
  'bid',
  'strategy',
  'lineup',
  'team_staff',
  'team_delegate',
] as const
export const AUCTION_PERMISSIONS = [
  'auction_setup',
  'auction_conduct',
  'auction_players',
  'auction_participants',
  'auction_correct',
  'auction_announce',
  'auction_finish',
  'auction_delegate',
] as const
export type Permission = (typeof TEAM_PERMISSIONS)[number] | (typeof AUCTION_PERMISSIONS)[number]
export const PERMISSION_LABELS: Record<Permission, string> = {
  bid: 'Place bids',
  strategy: 'Edit private strategy',
  lineup: 'Manage playing XI',
  team_staff: 'Manage team staff',
  team_delegate: 'Delegate team permissions',
  auction_setup: 'Configure auction / timer',
  auction_conduct: 'Conduct auction',
  auction_players: 'Manage player queue',
  auction_participants: 'Manage participants and invitations',
  auction_correct: 'Correct bids and sales',
  auction_announce: 'Broadcast announcements',
  auction_finish: 'Finalise auction',
  auction_delegate: 'Delegate auction permissions',
}
export type Unit = 'rupees' | 'lakhs' | 'points'
export type OverseasMode = 'disabled' | 'unlimited' | 'limited' | 'local'
export type Player = {
  name: string
  role?: string
  country?: string
  base?: number
  set?: string
  team?: string
  price?: number
  overseas?: boolean
  age?: number
  club?: string
  batting?: string
  bowling?: string
  photo_url?: string
}
export type Team = {
  purse: number
  startingPurse?: number
  retained?: Player[]
  color?: string
  logo_url?: string
}
export type AuctionConfig = {
  mode: 'ipl2027' | 'custom'
  unit: Unit
  duration: number
  maxSquad: number
  minSquad: number
  maxOverseas: number
  overseasMode: OverseasMode
  homeCountry: string
  reservePerSlot: number
  incrementMode: 'fixed' | 'slabs'
  increment: number
  resetTimer: boolean
  recallEnabled: boolean
  teams: Record<string, Team>
  players: Player[]
}
export type Bid = { player: string; team: string; amount: number; at: string; actor?: string }
export type AuctionState = Partial<AuctionConfig> & {
  stage?: 'draft' | 'ready' | 'live' | 'completed'
  paused?: boolean
  deadline?: string | null
  remainingSeconds?: number
  history?: Bid[]
  lotBids?: Bid[]
  sold?: Player[]
  unsold?: Player[]
  skipped?: Player[]
  lot?: Player | null
  bid?: number
  leader?: string | null
  recallRound?: boolean
  passed?: string[]
  readyTeams?: string[]
  lastSale?: Player | null
  lastResult?: { status: string; player: string; team?: string; amount?: number; at: string }
  announcement?: { message: string; at: string }
  activity?: { action: string; actor: string; at: string; details: Record<string, unknown> }[]
  finishedAt?: string
}
export type Member = {
  user_id: string
  role: string
  team: string | null
  permissions: Permission[]
  transferred_permissions?: Partial<Record<Permission, string>>
  name?: string
}
export type Watch = { player: string; priority: 'high' | 'medium' | 'low'; target: number }
export type TeamMessage = { message: string; author: string; at: string }
export type Suggestion = TeamMessage & { player: string; amount: number }
export type Workspace = {
  version: number
  data: {
    watchlist?: Watch[]
    lineup?: string[]
    allocations?: Record<string, number>
    messages?: TeamMessage[]
    suggestions?: Suggestion[]
  }
}
export type RoomSnapshot = {
  room?: {
    id: string
    name: string
    kind: 'auction' | 'tournament'
    version: number
    visibility: 'public' | 'private'
    state: unknown
    join_code?: string
    join_expires_at?: string
    scheduled_at?: string | null
  }
  host?: boolean
  member?: Member | null
  userId?: string | null
  roster?: Member[]
  requests?: { user_id: string; name: string; status: string; created_at: string }[]
  workspace?: Workspace | null
  pending?: boolean
  requestStatus?: string
  serverTime: string
}
export type RoomSummary = {
  id: string
  name: string
  kind: string
  visibility: string
  stage: string
  host: boolean
  created_at: string
  scheduled_at?: string
}
export type Template = { id: string; name: string; config: AuctionConfig }
export type RoomAction = (action: string, payload: Record<string, unknown>) => Promise<boolean>

export function stageOf(state: AuctionState) {
  return state.stage ?? (Object.keys(state.teams ?? {}).length ? 'live' : 'draft')
}
export function overseasModeOf(state: AuctionState): OverseasMode {
  return state.overseasMode ?? 'limited'
}
export function hasPermission(snapshot: RoomSnapshot, permission: Permission) {
  return (
    (!!snapshot.host && permission.startsWith('auction_')) ||
    !!snapshot.member?.permissions.includes(permission)
  )
}
export function formatMoney(amount: number, unit: Unit = 'lakhs') {
  if (unit === 'points') return amount.toLocaleString('en-IN') + ' pts'
  if (unit === 'rupees') return '₹' + amount.toLocaleString('en-IN')
  return amount >= 100
    ? '₹' +
        (amount / 100).toLocaleString('en-IN', {
          maximumFractionDigits: 2,
          minimumFractionDigits: 2,
        }) +
        ' Cr'
    : '₹' + amount.toLocaleString('en-IN') + ' L'
}
export function unitLabel(unit: Unit) {
  return unit === 'lakhs' ? 'lakh' : unit === 'rupees' ? '₹' : 'points'
}
export function squadOf(s: AuctionState, team: string) {
  return [...(s.teams?.[team]?.retained ?? []), ...(s.sold ?? []).filter((p) => p.team === team)]
}
export function incrementOf(s: AuctionState, bid: number) {
  return s.mode === 'ipl2027' || (s.incrementMode ?? 'slabs') === 'slabs'
    ? bid < 100
      ? 5
      : bid < 200
        ? 10
        : bid < 500
          ? 20
          : bid < 1000
            ? 25
            : 50
    : (s.increment ?? 1)
}
export function minimumBid(s: AuctionState) {
  return s.leader ? (s.bid ?? 0) + incrementOf(s, s.bid ?? 0) : (s.lot?.base ?? 0)
}
export function maxBid(s: AuctionState, team: string) {
  const reserve =
    Math.max(0, (s.minSquad ?? (s.mode === 'ipl2027' ? 18 : 0)) - squadOf(s, team).length - 1) *
    (s.reservePerSlot ?? (s.mode === 'ipl2027' ? 30 : 0))
  return Math.max(0, (s.teams?.[team]?.purse ?? 0) - reserve)
}
export function bidRestriction(
  s: AuctionState,
  team: string,
  remaining: number | null,
): string | null {
  if (stageOf(s) !== 'live' || !s.lot) return 'Waiting for nomination'
  if (s.paused) return 'Auction paused'
  if (remaining === 0) return 'Bidding closed'
  if (s.leader === team) return 'Your team is leading'
  const squad = squadOf(s, team)
  if (squad.length >= (s.maxSquad ?? 25)) return 'Squad is full'
  if (
    s.lot.overseas &&
    (overseasModeOf(s) === 'local' ||
      (overseasModeOf(s) === 'limited' &&
        squad.filter((p) => p.overseas).length >= (s.maxOverseas ?? 8)))
  )
    return 'Overseas limit reached'
  if (maxBid(s, team) < minimumBid(s)) return 'Insufficient eligible budget'
  return null
}
export function allAvailable(s: AuctionState) {
  return [
    ...(s.players ?? []),
    ...(s.skipped ?? []),
    ...(s.unsold ?? []),
    ...(s.lot ? [s.lot] : []),
    ...(s.sold ?? []),
  ]
}
export function timeLabel(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
export function clockText(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export function csvCells(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false
  const finish = () => {
    row.push(cell.trim())
    cell = ''
    if (row.some(Boolean)) rows.push(row)
    row = []
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && ch === ',') {
      row.push(cell.trim())
      cell = ''
    } else if (!quoted && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') i++
      finish()
    } else cell += ch
  }
  if (quoted) throw Error('Unclosed CSV quote')
  finish()
  return rows
}
export type ImportResult = {
  players: Player[]
  retained: Record<string, Player[]>
  errors: string[]
  total: number
}
export function parsePlayerImport(
  text: string,
  overseasMode: OverseasMode,
  homeCountry: string,
  unit: Unit = 'lakhs',
): ImportResult {
  const rows = csvCells(text.replace(/^\uFEFF/, '')),
    header = rows.shift()?.map((x) => x.toLowerCase()) ?? []
  const required = ['name', 'role']
  if (
    required.some((k) => !header.includes(k)) ||
    !header.some((k) => ['base_price', 'base_lakh', 'base'].includes(k))
  )
    throw Error('Required columns: name, role, base_price (or base_lakh)')
  if (rows.length > 1500) throw Error('Use at most 1,500 players per import')
  const players: Player[] = [],
    retained: Record<string, Player[]> = Object.create(null),
    errors: string[] = [],
    names = new Set<string>()
  rows.forEach((row, i) => {
    const get = (k: string) => row[header.indexOf(k)] ?? ''
    const name = get('name'),
      role = get('role').toUpperCase(),
      country = get('country'),
      raw = get('overseas').toLowerCase()
    const legacy = !get('base_price') && !get('base') && !!get('base_lakh')
    const base =
        Number(get('base_price') || get('base') || get('base_lakh')) *
        (legacy && unit === 'rupees' ? 100000 : 1),
      set = get('set') || 'General'
    const retainedTeam = get('retained_team'),
      price = Number(get('retained_price') || 0)
    const invalid = (message: string) => errors.push('Row ' + (i + 2) + ': ' + message)
    if (legacy && unit === 'points') {
      invalid('base_lakh cannot be used with points; use base_price')
      return
    }
    if (
      !name ||
      name.length > 150 ||
      !PLAYER_ROLES.some((v) => v === role) ||
      !Number.isSafeInteger(base) ||
      base < 1 ||
      base > 1e12 ||
      set.length > 80
    ) {
      invalid('Invalid name, playing role, base price or set')
      return
    }
    if (names.has(name.toLowerCase())) {
      invalid('Duplicate player ' + name)
      return
    }
    let overseas: boolean | undefined
    if (overseasMode !== 'disabled') {
      if (raw && !['true', 'false', 'yes', 'no', '1', '0'].includes(raw)) {
        invalid('Overseas must be yes/no')
        return
      }
      if (!raw && !country) {
        invalid('Country or overseas classification required')
        return
      }
      overseas = raw
        ? ['true', 'yes', '1'].includes(raw)
        : country.toLowerCase() !== homeCountry.trim().toLowerCase()
      if (overseasMode === 'local' && overseas) {
        invalid('Overseas player not eligible in local-only mode')
        return
      }
    }
    if (retainedTeam && (!Number.isSafeInteger(price) || price < 0 || price > 1e12)) {
      invalid('Invalid retained price')
      return
    }
    const age = get('age') ? Number(get('age')) : undefined
    if (age !== undefined && (!Number.isInteger(age) || age < 1 || age > 100)) {
      invalid('Invalid age')
      return
    }
    const photo = get('photo_url')
    if (photo && (!/^https:\/\//i.test(photo) || photo.length > 500)) {
      invalid('Photo URL must use HTTPS')
      return
    }
    const p: Player = {
      name,
      role,
      base,
      set,
      ...(country ? { country } : {}),
      ...(overseas !== undefined ? { overseas } : {}),
      ...(age ? { age } : {}),
      club: get('club'),
      batting: get('batting'),
      bowling: get('bowling'),
      photo_url: photo,
    }
    names.add(name.toLowerCase())
    if (retainedTeam) {
      p.price = price
      ;(retained[retainedTeam] ??= []).push(p)
    } else players.push(p)
  })
  return { players, retained, errors, total: rows.length }
}
export function validateConfig(c: AuctionConfig): string | null {
  if (!Number.isInteger(c.duration) || c.duration < 10 || c.duration > 600)
    return 'Timer must be 10–600 seconds'
  if (
    !Number.isInteger(c.maxSquad) ||
    c.maxSquad < 1 ||
    c.maxSquad > 1500 ||
    !Number.isInteger(c.minSquad) ||
    c.minSquad < 0 ||
    c.minSquad > c.maxSquad
  )
    return 'Invalid squad size rules'
  if (
    c.overseasMode === 'limited' &&
    (!Number.isInteger(c.maxOverseas) || c.maxOverseas < 0 || c.maxOverseas > c.maxSquad)
  )
    return 'Invalid overseas limit'
  if (c.overseasMode !== 'disabled' && !c.homeCountry.trim()) return 'Enter the home country'
  if (
    !Number.isSafeInteger(c.increment) ||
    c.increment < 1 ||
    c.increment > 1e12 ||
    !Number.isSafeInteger(c.reservePerSlot) ||
    c.reservePerSlot < 0 ||
    c.reservePerSlot > 1e12
  )
    return 'Invalid bid increment or reserve'
  const teams = Object.entries(c.teams)
  if (
    teams.length < 2 ||
    teams.length > 32 ||
    new Set(teams.map(([t]) => t.toLowerCase())).size !== teams.length ||
    teams.some(
      ([t, v]) =>
        !t.trim() ||
        t.length > 60 ||
        !Number.isSafeInteger(v.purse) ||
        v.purse < 1 ||
        v.purse > 1e12 ||
        (!!v.logo_url && (!/^https:\/\//i.test(v.logo_url) || v.logo_url.length > 500)),
    )
  )
    return 'Use 2–32 unique teams with positive budgets'
  if (!c.players.length || c.players.length > 1500) return 'Import or add 1–1,500 players'
  const all = [...c.players, ...teams.flatMap(([, v]) => v.retained ?? [])]
  if (new Set(all.map((p) => p.name.trim().toLowerCase())).size !== all.length)
    return 'Player names must be unique, including retained players'
  if (
    all.some(
      (p) =>
        !p.name.trim() || !Number.isSafeInteger(p.base ?? p.price) || Number(p.base ?? p.price) < 0,
    )
  )
    return 'Invalid player details'
  if (c.overseasMode !== 'disabled' && all.some((p) => typeof p.overseas !== 'boolean'))
    return 'Classify overseas eligibility for each player'
  if (c.overseasMode === 'local' && all.some((p) => p.overseas))
    return 'Local-only auction cannot contain overseas players'
  for (const [name, team] of teams) {
    const retained = team.retained ?? []
    if (
      retained.length > c.maxSquad ||
      ((c.overseasMode === 'local' || c.overseasMode === 'limited') &&
        retained.filter((p) => p.overseas).length >
          (c.overseasMode === 'local' ? 0 : c.maxOverseas))
    )
      return name + ' retained squad exceeds its limits'
    if (team.purse < Math.max(0, c.minSquad - retained.length) * c.reservePerSlot)
      return name + ' cannot cover the minimum squad reserve'
  }
  return null
}
export function csvText(rows: (string | number | undefined | null)[][]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          let text = String(value ?? '')
          if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text
          return '"' + text.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}
export function downloadCsv(filename: string, rows: (string | number | undefined | null)[][]) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', csvText(rows)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
