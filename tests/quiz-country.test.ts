import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { countQuestions, hasAvailableQuiz, quizHref, type QuizRow } from '../features/quiz/filters.ts'
import { isQuizCountry, QUIZ_COUNTRIES } from '../features/quiz/countries.ts'

test('country filtering supports multi-team questions and combines with existing filters', () => {
  const rows: QuizRow[] = [
    { era: '2020s', format: 'odi', difficulty: 'beginner', subject: 'world-cups', countries: ['IN', 'AU'], count: 3 },
    { era: '2010s', format: 'test', difficulty: 'expert', subject: 'international', countries: ['EN'], count: 2 },
    { era: '2020s', format: 'odi', difficulty: 'beginner', subject: 'world-cups', countries: [], count: 4 },
  ]
  assert.equal(countQuestions(rows, { country: 'IN' }), 3)
  assert.equal(countQuestions(rows, { country: 'AU' }), 3)
  assert.equal(hasAvailableQuiz(rows, { country: 'AU', format: 'test' }), false)
  assert.equal(hasAvailableQuiz(rows, { country: 'EN', difficulty: 'expert' }), true)
  assert.equal(countQuestions(rows, {}), 9)
})

test('country and game modes use the established quiz URL', () => {
  assert.equal(quizHref({ country: 'IN', mode: 'practice' }, 15), '/quiz/play?country=IN&mode=practice&count=15')
  assert.equal(quizHref({ mode: 'survival' }, 20), '/quiz/play?mode=survival&count=20')
  assert.equal(isQuizCountry('IN'), true)
  assert.equal(isQuizCountry('ZZ'), false)
  assert.equal(new Set(QUIZ_COUNTRIES.map((team) => team.code)).size, QUIZ_COUNTRIES.length)
})
