import { test } from 'node:test'
import assert from 'node:assert/strict'
import { balls, resource, innings, calculate, par } from '../features/dls/engine.ts'
const base = {
  score: '250',
  start1: '50',
  start2: '50',
  breaks1: [],
  breaks2: [],
  chase: '100',
  played: '20',
  wickets: '2',
  g50: '245',
  minimum: '20',
}
test('cricket notation', () => {
  assert.equal(balls('12.3'), 75)
  assert.throws(() => balls('12.6'))
})
test('resource endpoints', () => {
  assert.equal(resource(300, 0), 100)
  assert.equal(resource(0, 0), 0)
  assert.equal(resource(120, 10), 0)
})
test('uninterrupted target', () => assert.equal(calculate(base).target, 251))
test('reduced chase before start', () =>
  assert.equal(calculate({ ...base, start2: '40' }).target, 224))
test('extra resources', () => assert.equal(par(200, 80, 100, 245), 249))
test('multiple interruptions', () => {
  const a = innings(300, [
    { at: '10', wickets: '1', revised: '40' },
    { at: '20', wickets: '3', revised: '30' },
  ])
  assert.equal(a.quota, 180)
  assert.ok(a.available < 100)
})
test('reject impossible quota', () =>
  assert.throws(() => innings(120, [{ at: '10', wickets: '1', revised: '9' }])))
test('all out has no remaining resources', () =>
  assert.equal(calculate({ ...base, wickets: '10' }).remaining, 0))
test('minimum overs', () => assert.equal(calculate({ ...base, played: '10' }).eligible, false))
