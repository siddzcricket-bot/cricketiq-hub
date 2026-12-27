import test from 'node:test'
import assert from 'node:assert/strict'
import { parseArchiveParams, archiveHref, PAGE_SIZE } from '../features/articles/filters.ts'
import { assessTeams, IPL_TEAMS } from '../features/rooms/automatic.ts'
import { safeRoomReturn } from '../features/auth/room-return.ts'
test('article archive retains author, sorting, date and pagination', () => {
  const f = parseArchiveParams({
    author: '00000000-0000-0000-0000-000000000001',
    sort: 'views',
    page: '3',
    from: '2026-01-01',
    to: '2026-12-31',
    q: 'cricket',
  })
  assert.equal(PAGE_SIZE, 24)
  assert.equal(f.sort, 'views')
  assert.equal(f.page, 3)
  assert.ok(archiveHref(f).includes('author='))
  assert.ok(archiveHref(f).includes('from=2026-01-01'))
  assert.equal(parseArchiveParams({ author: 'not-valid', sort: 'hack' }).author, null)
})
test('automatic IPL game uses ten unique franchises; ranking favors squad completion', () => {
  assert.equal(new Set(IPL_TEAMS).size, 10)
  const state = {
    teams: {
      RCB: {
        purse: 100,
        retained: Array.from({ length: 18 }, (_, i) => ({
          name: 'Player ' + i,
          role: ['BATTER', 'BOWLER', 'WICKETKEEPER', 'ALL-ROUNDER'][i % 4],
          overseas: false,
        })),
      },
      MI: { purse: 500, retained: [{ name: 'One', role: 'BATTER', overseas: true }] },
    },
    sold: [],
  }
  const ranks = assessTeams(state)
  assert.equal(ranks[0].team, 'RCB')
  assert.equal(ranks[1].overseas, 1)
  assert.ok(ranks.every((r) => r.score >= 0 && r.score <= 100))
})
test('login return supports contributor, bookmarks and automatic game without external redirects', () => {
  assert.equal(safeRoomReturn('/contributor'), '/contributor')
  assert.equal(safeRoomReturn('/bookmarks'), '/bookmarks')
  assert.equal(safeRoomReturn('/games/auction/automatic'), '/games/auction/automatic')
  assert.equal(safeRoomReturn('https://example.com/contributor'), '/')
})
