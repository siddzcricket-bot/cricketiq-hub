import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parsePlayerImport,
  formatMoney,
  minimumBid,
  maxBid,
  bidRestriction,
  hasPermission,
  validateConfig,
  stageOf,
  csvText,
  type AuctionConfig,
  type AuctionState,
  type RoomSnapshot,
} from '../features/rooms/auction.ts'

const config: AuctionConfig = {
  mode: 'custom',
  unit: 'rupees',
  duration: 120,
  maxSquad: 5,
  minSquad: 3,
  maxOverseas: 0,
  overseasMode: 'disabled',
  homeCountry: '',
  reservePerSlot: 500,
  incrementMode: 'fixed',
  increment: 100,
  resetTimer: true,
  recallEnabled: true,
  teams: { A: { purse: 3000 }, B: { purse: 3000 } },
  players: [{ name: 'Player A', role: 'BATTER', base: 500, set: 'General' }],
}
test('local auction without nationality or overseas fields', () => {
  const result = parsePlayerImport(
    'name,role,base_price\nLocal Player,BATTER,1000',
    'disabled',
    'India',
    'rupees',
  )
  assert.equal(result.errors.length, 0)
  assert.equal(result.players[0].overseas, undefined)
  assert.equal(validateConfig(config), null)
})
test('overseas limits are optional, local-only eligibility is validated, and legacy base_lakh converts safely', () => {
  const csv = 'name,role,base_lakh,country\nForeign,BOWLER,30,Australia'
  assert.equal(parsePlayerImport(csv, 'limited', 'India', 'lakhs').players[0].overseas, true)
  assert.equal(parsePlayerImport(csv, 'local', 'India', 'rupees').errors.length, 1)
  assert.equal(parsePlayerImport(csv, 'disabled', 'India', 'rupees').players[0].base, 3000000)
  assert.equal(parsePlayerImport(csv, 'disabled', 'India', 'points').errors.length, 1)
  assert.equal(
    parsePlayerImport('name,role,base_price\nA,BOWLER,1\na,BATTER,2', 'disabled', 'India').errors
      .length,
    1,
  )
})
test('CSV supports quoted cells, retained players, and safe spreadsheet exports', () => {
  const result = parsePlayerImport(
    'name,role,base_price,set,retained_team,retained_price\n"Smith, J",BATTER,500,Set 1,A,200',
    'disabled',
    'India',
    'rupees',
  )
  assert.equal(result.retained.A[0].name, 'Smith, J')
  assert.equal(result.retained.A[0].price, 200)
  assert.match(csvText([['=HYPERLINK("bad")']]), /^"'=/)
})
test('custom auction reserves, increment, and squad restrictions match server contract', () => {
  const s: AuctionState = { ...config, stage: 'live', lot: config.players[0], bid: 0 }
  assert.equal(maxBid(s, 'A'), 2000)
  assert.equal(minimumBid(s), 500)
  assert.equal(bidRestriction(s, 'A', 120), null)
  assert.equal(minimumBid({ ...s, bid: 500, leader: 'B' }), 600)
  assert.equal(bidRestriction({ ...s, bid: 500, leader: 'A' }, 'A', 60), 'Your team is leading')
  assert.equal(
    bidRestriction({ ...s, overseasMode: 'limited', lot: { ...s.lot!, overseas: true } }, 'A', 60),
    'Overseas limit reached',
  )
  assert.equal(
    bidRestriction({ ...s, overseasMode: 'disabled', lot: { ...s.lot!, overseas: true } }, 'A', 60),
    null,
  )
  assert.equal(bidRestriction(s, 'A', 0), 'Bidding closed')
})
test('IPL legacy increment and retain rules remain compatible', () => {
  const s: AuctionState = {
    mode: 'ipl2027',
    stage: 'live',
    unit: 'lakhs',
    teams: { A: { purse: 1000, retained: [] } },
    lot: { name: 'P', base: 30 },
    leader: 'B',
    bid: 200,
  }
  assert.equal(minimumBid(s), 220)
  assert.equal(maxBid(s, 'A'), 490)
  assert.equal(formatMoney(200, 'lakhs'), '₹2.00 Cr')
  assert.equal(stageOf({ teams: s.teams }), 'live')
  assert.equal(stageOf({ teams: {} }), 'draft')
})
test('permission transfer cannot be bypassed using a descriptive role', () => {
  const owner: RoomSnapshot = {
    serverTime: new Date().toISOString(),
    member: { user_id: '1', role: 'owner', team: 'A', permissions: ['strategy'] },
  }
  assert.equal(hasPermission(owner, 'bid'), false)
  assert.equal(
    hasPermission(
      { ...owner, member: { ...owner.member!, role: 'analyst', permissions: ['bid'] } },
      'bid',
    ),
    true,
  )
  assert.equal(hasPermission({ ...owner, host: true, member: null }, 'auction_correct'), true)
  assert.equal(hasPermission({ ...owner, host: true, member: null }, 'bid'), false)
})

test('room invitation return paths never redirect outside CricketIQ', async () => {
  const { safeRoomReturn } = await import('../features/auth/room-return.ts')
  assert.equal(safeRoomReturn('/rooms?code=ABCDEF123456'), '/rooms?code=ABCDEF123456')
  assert.equal(safeRoomReturn('https://evil.example/rooms'), '/')
  assert.equal(safeRoomReturn('/rooms/../../outside'), '/')
  assert.equal(safeRoomReturn('//evil.example/rooms'), '/')
})
