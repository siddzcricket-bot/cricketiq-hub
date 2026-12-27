import assert from 'node:assert/strict'
import test from 'node:test'
import {
  dateCoverage,
  duplicateKey,
  filters,
  inputRecord,
  parseContentCsv,
  rpcFilters,
  validDate,
} from '../features/content-admin/model.ts'
import { groupGuessRows, makeRound, type GuessRow } from '../features/games/guess.ts'
const prefix = 'player_name,country,era,difficulty,hint\n'
test('same player with distinct hints and levels is valid; normalized repeated clue is duplicate', () => {
  const rows = parseContentCsv(
    'guess',
    prefix +
      'Sachin Tendulkar,India,Classic,Easy,First achievement\nSachin Tendulkar,India,Classic,Hard,Second achievement\n SACHIN  TENDULKAR ,india,Classic,Hard, first  achievement \n',
  )
  assert.equal(rows[0].issues.length, 0)
  assert.equal(rows[1].issues.length, 0)
  assert.match(rows[2].issues.join(' '), /Duplicate/)
  assert.notEqual(duplicateKey('guess', rows[0].record), duplicateKey('guess', rows[1].record))
})
test('same namesake from another country is a separate identity', () => {
  const a = inputRecord('guess', {
    player_name: 'Same Name',
    country: 'India',
    era: 'Modern',
    hint: 'A clue',
  })
  assert.notEqual(duplicateKey('guess', a), duplicateKey('guess', { ...a, country: 'Australia' }))
})
test('history calendar dates and same-date normalized duplicate titles', () => {
  const rows = parseContentCsv(
    'history',
    'event_date,title,description\n2000-02-29,Milestone,"A comma, in the text"\n2001-02-29,Invalid date,Description\n2000-02-29, MILESTONE ,Other\n2004-02-29,Milestone,Another year',
  )
  assert.equal(rows[0].issues.length, 0)
  assert.match(rows[1].issues.join(' '), /valid YYYY/)
  assert.match(rows[2].issues.join(' '), /Duplicate/)
  assert.equal(rows[3].issues.length, 0)
  assert.equal(validDate('2025-02-29'), false)
  assert.equal(dateCoverage({ '02-29': 2 }).length, 366)
  assert.equal(dateCoverage({ '02-29': 2 }).find((d) => d.day === '02-29')?.count, 2)
})
test('import cap and malformed date selection fail safely', () => {
  assert.throws(
    () =>
      parseContentCsv(
        'guess',
        prefix +
          Array.from({ length: 501 }, (_, i) => 'Player,India,Modern,Medium,Hint ' + i).join('\n'),
      ),
    /500/,
  )
  assert.throws(() => filters({ fromTime: '12:00' }), /date/)
  const f = rpcFilters(
    filters({
      fromDate: '2026-12-26',
      fromTime: '10:00',
      toDate: '2026-12-26',
      toTime: '10:01',
      batch: '4',
    }),
  )
  assert.equal(f.from, '2026-12-26T04:30:00.000Z')
  assert.equal(f.to, '2026-12-26T04:32:00.000Z')
})
test('rounds use distinct clues and answer options, repeating a player only with a new combination', () => {
  const rows: GuessRow[] = Array.from({ length: 4 }, (_, i) =>
    Array.from({ length: 5 }, (_, j) => ({
      id: 1 + i * 5 + j,
      player_name: 'Player ' + i,
      country: 'India',
      era: 'Modern',
      role: 'Batter',
      difficulty: j === 0 ? 'Hard' : 'Easy',
      hint: 'Hint ' + i + ' ' + j,
      explanation: '',
    })),
  ).flat()
  const groups = groupGuessRows(rows)
  const round = makeRound(groups.slice(0, 1), groups, 5, 'Hard')
  assert.equal(round.length, 5)
  assert.equal(
    new Set(
      round.map((q) =>
        q.hints
          .map((h) => h.id)
          .sort()
          .join(','),
      ),
    ).size,
    5,
  )
  for (const q of round) {
    assert.equal(new Set(q.options).size, 4)
    assert.equal(q.hints[0].difficulty, 'Hard')
    assert.ok(q.options.includes(q.player.name))
  }
  assert.deepEqual(makeRound(groups.slice(0, 1), groups.slice(0, 2), 5, ''), [])
})
