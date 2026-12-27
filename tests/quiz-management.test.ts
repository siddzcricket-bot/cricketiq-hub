import assert from 'node:assert/strict'
import test from 'node:test'
import { quizDateRange, istQuickDates, istDate, istTime } from '../features/admin/quiz-dates.ts'
import {
  findQuizDuplicates,
  normaliseQuestion,
  type DuplicateQuestion,
} from '../features/admin/quiz-duplicates.ts'

test('IST dates and inclusive end minutes/seconds convert consistently to UTC', () => {
  assert.deepEqual(
    quizDateRange({ fromDate: '2026-12-25', toDate: '2026-12-25', fromTime: '', toTime: '' }),
    { from: '2026-12-24T18:30:00.000Z', to: '2026-12-25T18:30:00.000Z' },
  )
  assert.deepEqual(
    quizDateRange({
      fromDate: '2026-12-25',
      toDate: '2026-12-25',
      fromTime: '10:30:05',
      toTime: '10:30:05',
    }),
    { from: '2026-12-25T05:00:05.000Z', to: '2026-12-25T05:00:06.000Z' },
  )
  assert.ok(quizDateRange({ fromDate: '', toDate: '', fromTime: '10:30', toTime: '' }).error)
  assert.ok(
    quizDateRange({ fromDate: '2026-12-26', toDate: '2026-12-25', fromTime: '', toTime: '' }).error,
  )
  assert.equal(istQuickDates(new Date('2026-12-24T19:00:00Z'))[0].fromDate, '2026-12-25')
  assert.match(istDate('2026-12-24T19:00:00Z'), /25 Dec 2026/)
  assert.match(istTime('2026-12-24T19:00:00Z'), /12:30:00/i)
})
function row(id: number, question_text: string): DuplicateQuestion {
  return {
    id,
    question_text,
    category_id: null,
    era: null,
    format: null,
    difficulty: 'beginner',
    is_published: false,
    created_at: '2026-12-25T00:00:00Z',
  }
}
test('duplicates classify exact, normalized and similar candidates without automatic deletion', () => {
  assert.equal(normaliseQuestion('  Ｗho WON? '), 'who won')
  const rows = [
    row(1, 'Who won the 2011 Cricket World Cup?'),
    row(2, 'Who won the 2011 Cricket World Cup?'),
    row(3, 'Who won the 2011 Cricket World Cup!!!'),
    row(4, 'Which team won the 2011 Cricket World Cup final?'),
    row(5, 'Who scored the fastest century in an ODI?'),
  ]
  const result = findQuizDuplicates(rows)
  assert.deepEqual(
    result.pairs.map((pair) => pair.type),
    ['Exact', 'Normalised', 'Similar'],
  )
  assert.ok(!result.pairs.some((pair) => pair.second.id === 5))
  assert.equal(findQuizDuplicates(rows, 1).pairs.length, 1)
  assert.equal(findQuizDuplicates(rows, 1).truncated, true)
})
