import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseQuizFilters,
  quizConditions,
  quizListHref,
  quizSortHref,
  readBulkFilters,
  parsePublicationRequest,
  quizFilterFields,
  parseManagementRequest,
} from '../features/admin/quiz-list-params.ts'

test('quiz list validates filters and preserves every filter in pagination', () => {
  const filters = parseQuizFilters({
    q: 'World Cup',
    status: 'draft',
    category: '12',
    era: '2000s',
    format: 'odi',
    difficulty: 'expert',
    sort: 'question_asc',
    page: '2',
  })
  assert.equal(filters.page, 2)
  assert.equal(filters.status, 'draft')
  assert.equal(
    quizListHref(filters, { page: 3 }),
    '/admin/quiz?q=World+Cup&status=draft&category=12&era=2000s&format=odi&difficulty=expert&sort=question_asc&page=3',
  )
  assert.match(quizSortHref(filters, 'question'), /sort=question_desc$/)
  assert.equal(quizConditions(filters).length, 7)
})

test('invalid filters cannot become database conditions; search strips wildcard syntax', () => {
  const filters = parseQuizFilters({
    q: '%_(*test)',
    status: 'anything',
    category: '-1',
    era: 'future',
    format: 'invalid',
    difficulty: 'invalid',
    sort: 'unknown_asc',
    page: '-2',
  })
  assert.equal(filters.status, 'all')
  assert.equal(filters.category, '')
  assert.equal(filters.era, '')
  assert.equal(filters.format, '')
  assert.equal(filters.difficulty, '')
  assert.equal(filters.page, 1)
  assert.deepEqual(quizConditions(filters), [
    { column: 'deleted_at', operator: 'is', value: 'null' },
    { column: 'question_text', operator: 'ilike', value: '%test%' },
  ])
})

test('uncategorised and published filters have exact matching conditions', () => {
  assert.deepEqual(quizConditions(parseQuizFilters({ category: 'none', status: 'published' })), [
    { column: 'deleted_at', operator: 'is', value: 'null' },
    { column: 'is_published', operator: 'eq', value: true },
    { column: 'category_id', operator: 'is', value: 'null' },
  ])
})

test('bulk scope rejects missing or invalid filters rather than expanding the update', () => {
  const form = new FormData()
  assert.equal(readBulkFilters(form), null)
  for (const [key, value] of Object.entries({
    ...quizFilterFields(parseQuizFilters({ status: 'draft', category: '12' })),
  }))
    form.set(key, value)
  assert.equal(readBulkFilters(form)?.category, '12')
  form.set('category', 'not-an-id')
  assert.equal(readBulkFilters(form), null)
  form.set('category', '12')
  form.set('status', 'not-a-status')
  assert.equal(readBulkFilters(form), null)
})

function bulkForm() {
  const form = new FormData()
  for (const [key, value] of Object.entries({
    ...quizFilterFields(parseQuizFilters({})),
    scope: 'selected',
    publication: 'publish',
    expected: '2',
  }))
    form.set(key, value)
  return form
}

test('selected publication requires valid IDs; the matching scope is explicit', () => {
  const form = bulkForm()
  assert.ok('error' in parsePublicationRequest(form))
  form.append('question_id', '12')
  form.append('question_id', '12')
  form.append('question_id', '14')
  const selection = parsePublicationRequest(form)
  assert.ok(!('error' in selection))
  assert.deepEqual(selection.ids, ['12', '14'])
  assert.equal(selection.published, true)
  form.set('scope', 'matching')
  const matching = parsePublicationRequest(form)
  assert.ok(!('error' in matching))
  assert.equal(matching.scope, 'matching')
  assert.deepEqual(matching.ids, [])
  form.set('scope', 'unknown')
  assert.ok('error' in parsePublicationRequest(form))
})

test('individual unpublish overrides an all-matching bulk selection', () => {
  const form = bulkForm()
  form.set('scope', 'matching')
  form.append('question_id', '12')
  form.set('rowAction', 'unpublish:42')
  const result = parsePublicationRequest(form)
  assert.ok(!('error' in result))
  assert.equal(result.published, false)
  assert.equal(result.scope, 'selected')
  assert.deepEqual(result.ids, ['42'])
})

test('trash and batch filters safely constrain actions and reject invalid dates', () => {
  const form = new FormData()
  const filters = parseQuizFilters({
    view: 'trash',
    batch: '12',
    fromDate: '2026-12-25',
    fromTime: '10:30',
    toDate: '2026-12-25',
    toTime: '10:31',
  })
  for (const [key, value] of Object.entries(quizFilterFields(filters))) form.set(key, value)
  form.set('scope', 'matching')
  form.set('expected', '1205')
  form.set('action', 'restore')
  const result = parseManagementRequest(form)
  assert.ok(!('error' in result))
  assert.equal(result.expected, 1205)
  assert.deepEqual(quizConditions(filters), [
    { column: 'deleted_at', operator: 'not.is', value: 'null' },
    { column: 'import_batch_id', operator: 'eq', value: '12' },
    { column: 'created_at', operator: 'gte', value: '2026-12-25T05:00:00.000Z' },
    { column: 'created_at', operator: 'lt', value: '2026-12-25T05:02:00.000Z' },
  ])
  form.set('action', 'publish')
  assert.ok('error' in parseManagementRequest(form))
  form.set('action', 'purge')
  form.set('batch', 'garbage')
  assert.ok('error' in parseManagementRequest(form))
  form.set('batch', '12')
  form.set('fromDate', '2026-02-30')
  assert.ok('error' in parseManagementRequest(form))
})

test('bulk edit permits only classification fields and preserves unspecified values', () => {
  const form = bulkForm()
  form.set('action', 'edit')
  form.set('scope', 'matching')
  form.set('expected', '12')
  form.set('edit_category', '')
  form.set('edit_era', 'keep')
  form.set('edit_difficulty', 'expert')
  const result = parseManagementRequest(form)
  assert.ok(!('error' in result))
  assert.deepEqual(result.changes, { category: '', difficulty: 'expert' })
  form.set('edit_difficulty', 'invalid')
  assert.ok('error' in parseManagementRequest(form))
})
