import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { hasAvailableQuiz, quizHref, type QuizAvailability } from '../features/quiz/filters.ts'

const rows: QuizAvailability[] = [
  { subject: 'ipl', era: '2020s', format: 't20_league', difficulty: 'beginner' },
  { subject: 'world-cups', era: '2010s', format: 'odi', difficulty: 'expert' },
]

test('the quiz selector checks matching combinations without exposing counts', () => {
  assert.equal(hasAvailableQuiz(rows, {}), true)
  assert.equal(hasAvailableQuiz(rows, { subject: 'ipl', format: 't20_league' }), true)
  assert.equal(hasAvailableQuiz(rows, { subject: 'ipl', difficulty: 'expert' }), false)
  assert.equal(hasAvailableQuiz(rows, { era: '2010s', format: 't20_league' }), false)
  assert.equal(hasAvailableQuiz([], {}), false)
})

test('the quiz selector uses the existing play route and round-length parameter', () => {
  assert.equal(quizHref({ subject: 'ipl', difficulty: 'beginner' }, 15), '/quiz/play?subject=ipl&difficulty=beginner&count=15')
})
