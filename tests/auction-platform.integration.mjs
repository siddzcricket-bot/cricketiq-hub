// Optional integration tests using a fresh in-memory PostgreSQL-compatible database.
// npm install --no-save --package-lock=false @electric-sql/pglite
// node tests/auction-platform.integration.mjs
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated;`)
for (const file of [
  '0001_core_schema.sql',
  '0002_core_schema.sql',
  '0004_grants.sql',
  '0011_cricket_rooms.sql',
  '0012_auction_rules.sql',
  '0013_auction_rounds.sql',
  '0014_auction_timer.sql',
  '0018_auction_platform.sql',
]) {
  try {
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'))
    console.log('Applied', file)
  } catch (e) {
    console.error('MIGRATION FAILED', file, e.message, e.position, e.detail)
    process.exit(1)
  }
}

const ids = Array.from(
  { length: 7 },
  (_, i) => '00000000-0000-0000-0000-' + String(i + 1).padStart(12, '0'),
)
const [host, owner, coach, staff, other, helper, outsider] = ids
for (const [i, uid] of ids.entries())
  await db.query('insert into auth.users values($1,$2)', [uid, 'person' + i + '@test.example'])
await db.exec('set role authenticated')
const who = async (uid) => db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid])
const one = async (sql, args = []) => {
  const r = await db.query(sql, args)
  return Object.values(r.rows[0] ?? {})[0]
}
await who(host)
const rid = await one("select create_cricket_room_v2('auction','Local auction','private',null,168)")
const read = async (id = rid) => one('select read_cricket_room_v2($1)', [id])
let room = await read(),
  version = Number(room.room.version),
  code = room.room.join_code
const act = async (action, p = {}, id = rid, v = version) => {
  const x = await one('select manage_cricket_room($1,$2,$3,$4::jsonb)', [
    id,
    v,
    action,
    JSON.stringify(p),
  ])
  if (id === rid) version = Number(x)
  return Number(x)
}
const workspace = async () => (await read()).workspace?.version ?? 0
const teamAct = async (action, p) =>
  one('select manage_cricket_team($1,$2,$3,$4::jsonb)', [
    rid,
    await workspace(),
    action,
    JSON.stringify(p),
  ])
const setup = {
  mode: 'custom',
  unit: 'rupees',
  duration: 120,
  maxSquad: 3,
  minSquad: 2,
  maxOverseas: 0,
  overseasMode: 'disabled',
  homeCountry: '',
  reservePerSlot: 500,
  incrementMode: 'fixed',
  increment: 100,
  resetTimer: true,
  recallEnabled: true,
  teams: { A: { purse: 5000, retained: [] }, B: { purse: 8000, retained: [] } },
  players: [
    { name: 'Local batter', role: 'BATTER', base: 500, set: 'Batters' },
    { name: 'Local bowler', role: 'BOWLER', base: 500, set: 'Bowlers' },
    { name: 'Local keeper', role: 'WICKETKEEPER', base: 800, set: 'Keepers' },
  ],
}
await act('setup', setup)
assert.equal((await read()).room.state.overseasMode, 'disabled')
await one("select save_cricket_auction_template($1,'Local template')", [rid])
assert.equal(Number(await one('select count(*) from cricket_auction_templates')), 1)
await who(outsider)
await assert.rejects(read(), /Private room/)
assert.equal(Number(await one('select count(*) from cricket_rooms where id=$1', [rid])), 0)
for (const [uid, role, team] of [
  [owner, 'owner', 'A'],
  [coach, 'head-coach', 'A'],
  [staff, 'analyst', 'A'],
  [other, 'owner', 'B'],
  [helper, 'auction-staff', null],
]) {
  await who(uid)
  assert.equal((await one('select join_cricket_room($1)', [code])).status, 'pending')
  assert.equal((await read()).pending, true)
  await who(host)
  await act('assign', { user_id: uid, role, team })
}
await who(host)
await act('delegate', {
  user_id: helper,
  operation: 'grant',
  permissions: [
    'auction_conduct',
    'auction_correct',
    'auction_announce',
    'auction_delegate',
    'auction_setup',
  ],
})
await who(owner)
await act('delegate', {
  user_id: staff,
  operation: 'transfer',
  permissions: ['bid', 'strategy', 'lineup'],
})
assert.ok(!(await read()).member.permissions.includes('bid'))
await assert.rejects(
  act('delegate', { user_id: other, operation: 'grant', permissions: ['team_staff'] }),
  /own team/,
)
await who(staff)
assert.ok((await read()).member.permissions.includes('bid'))
await assert.rejects(
  act('delegate', { user_id: coach, operation: 'grant', permissions: ['auction_conduct'] }),
  /own team/,
)
await teamAct('watch', { player: 'Local batter', priority: 'high', target: 1500 })
await teamAct('message', { message: 'Private team plan' })
assert.equal((await read()).workspace.data.messages[0].message, 'Private team plan')
await who(host)
assert.equal((await read()).workspace, null)
assert.equal(
  Number(await one('select count(*) from cricket_team_workspaces where room_id=$1', [rid])),
  0,
)
await who(other)
assert.equal((await read()).workspace.data.messages.length, 0)
await who(helper)
assert.ok((await read()).member.permissions.includes('auction_conduct'))
await act('start')
await act('nominate', { name: 'Local batter' })
await who(owner)
await assert.rejects(act('bid', { amount: 500 }), /Bidding permission/)
await who(staff)
await act('bid', { amount: 500 })
await assert.rejects(act('bid', { amount: 600 }), /Bid exceeds/)
await who(other)
await assert.rejects(act('bid', { amount: 600 }, rid, version - 1), /Room changed/)
await act('bid', { amount: 600 })
await who(helper)
await act('pause')
await act('undo_bid', { reason: 'Incorrect bid' })
assert.equal((await read()).room.state.leader, 'A')
await act('resume')
await act('sold')
assert.equal((await read()).room.state.teams.A.purse, 4500)
await act('pause')
await act('undo_sale', { reason: 'Incorrect sale' })
assert.equal((await read()).room.state.teams.A.purse, 5000)
assert.equal((await read()).room.state.players[0].name, 'Local batter')
await act('resume')
await act('nominate', { name: 'Local batter' })
await who(staff)
await assert.rejects(act('bid', { amount: 4900 }), /Bid exceeds/)
await act('bid', { amount: 1000 })
await who(helper)
await act('sold')
await act('skip_set', { set: 'Bowlers' })
await act('nominate', { name: 'Local keeper' })
await act('unsold')
await act('recall')
assert.equal((await read()).room.state.players.length, 2)
await who(staff)
await teamAct('lineup', { players: ['Local batter'] })
await assert.rejects(teamAct('lineup', { players: ['Local keeper'] }), /Only unique/)
await who(host)
await act('finish', { confirmIncomplete: true })
assert.equal((await read()).room.state.stage, 'completed')
await assert.rejects(act('nominate', { name: 'Local keeper' }), /complete/)
console.log(
  'PASS local auction, private RLS, team transfer, assistant rights, stale bids, reserve, corrections, recall, private strategy, finalisation',
)
const ipl = JSON.parse(readFileSync('features/rooms/ipl-2027.json'))
const iplId = await one("select create_cricket_room_v2('auction','IPL','public',null,168)")
let iv = 0
const ia = async (a, p = {}) => {
  iv = Number(
    await one('select manage_cricket_room($1,$2,$3,$4::jsonb)', [iplId, iv, a, JSON.stringify(p)]),
  )
}
await ia('setup', { ...ipl, mode: 'ipl2027', duration: 120, resetTimer: true, recallEnabled: true })
let is = (await read(iplId)).room.state
assert.equal(is.maxSquad, 25)
assert.equal(is.maxOverseas, 8)
assert.equal(is.minSquad, 18)
assert.equal(is.reservePerSlot, 30)
await ia('assign', { user_id: helper, role: 'co-auctioneer', team: null })
await ia('assign', { user_id: owner, role: 'owner', team: 'RCB' })
await ia('assign', { user_id: staff, role: 'analyst', team: 'RCB' })
await ia('assign', { user_id: coach, role: 'head-coach', team: 'RCB' })
await who(coach)
await ia('delegate', {
  user_id: staff,
  operation: 'transfer',
  permissions: ['strategy', 'team_delegate'],
})
assert.ok(!(await read(iplId)).member.permissions.includes('team_delegate'))
await who(staff)
assert.ok((await read(iplId)).member.permissions.includes('team_delegate'))
await who(coach)
await ia('delegate', {
  user_id: staff,
  operation: 'reclaim',
  permissions: ['strategy', 'team_delegate'],
})
assert.ok((await read(iplId)).member.permissions.includes('team_delegate'))
await who(staff)
assert.ok(!(await read(iplId)).member.permissions.includes('team_delegate'))
await who(owner)
await assert.rejects(
  ia('delegate', { user_id: coach, operation: 'transfer', permissions: ['bid'] }),
  /already has/,
)

await ia('delegate', { user_id: staff, operation: 'transfer', permissions: ['bid'] })
await who(helper)
await ia('start')
await ia('nominate', { name: ipl.players[0].name })
await who(staff)
await ia('bid', { amount: ipl.players[0].base })
await who(helper)
await ia('sold')
is = (await read(iplId)).room.state
assert.equal(is.sold[0].team, 'RCB')
assert.equal(is.teams.RCB.purse, ipl.teams.RCB.purse - ipl.players[0].base)
console.log('PASS IPL snapshot, unchanged IPL limits, same team/auctioneer delegation and selling')

await who(host)
await ia('assign', { user_id: outsider, role: 'auction-staff', team: null })
await who(helper)
await ia('delegate', { user_id: outsider, operation: 'transfer', permissions: ['auction_conduct'] })
assert.ok(!(await read(iplId)).member.permissions.includes('auction_conduct'))
await assert.rejects(ia('nominate', { name: ipl.players[1].name }), /Auction permission required/)
await who(outsider)
await ia('nominate', { name: ipl.players[1].name })
// Simulate all clients disconnecting until the server deadline has expired.
await db.exec('reset role')
await db.query(
  "update cricket_rooms set state=jsonb_set(state,'{deadline}',to_jsonb(clock_timestamp()-interval '1 second')) where id=$1",
  [iplId],
)
await db.exec('set role authenticated')
await who(outsider)
const expired = (await read(iplId)).room.state
assert.equal(expired.lot, null)
assert.equal(expired.unsold[0].name, ipl.players[1].name)
iv = Number((await read(iplId)).room.version)
await who(helper)
await ia('delegate', { user_id: outsider, operation: 'reclaim', permissions: ['auction_conduct'] })
assert.ok((await read(iplId)).member.permissions.includes('auction_conduct'))
await who(outsider)
assert.ok(!(await read(iplId)).member.permissions.includes('auction_conduct'))
console.log(
  'PASS IPL head coach transfer/reclaim, exclusive transfer validation, auctioneer transfer/reclaim, expired-lot settlement',
)
await db.close()
