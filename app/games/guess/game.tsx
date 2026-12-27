'use client'
import { useConfirmation } from '@/components/use-confirmation'

import { useState } from 'react'
import { makeRound, type GuessPlayer, type GuessQuestion } from '@/features/games/guess'
import { recordGuessResult, recordGuessStart } from '@/features/games/activity-actions'

type Category = 'country' | 'era'
const categories: { key: Category; label: string }[] = [
  { key: 'country', label: 'Country' },
  { key: 'era', label: 'Era' },
]
const button = 'rounded-lg border border-navy-700 px-4 py-3 disabled:opacity-50'
const panel = 'rounded-xl border border-navy-700 bg-navy-900 p-5'

export default function GuessGame({ players }: { players: GuessPlayer[] }) {
  const { ask, confirmation } = useConfirmation()

  const [filters, setFilters] = useState<Record<Category, string>>({
    country: '',
    era: '',
  })
  const [mode, setMode] = useState<'random' | Category>('random')
  const [difficulty, setDifficulty] = useState('')
  const [length, setLength] = useState(10)
  const [questions, setQuestions] = useState<GuessQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [hintCount, setHintCount] = useState(1)
  const [answer, setAnswer] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [error, setError] = useState('')
  const [roundId, setRoundId] = useState('')
  const [answers, setAnswers] = useState<
    { hintIds: number[]; correct: boolean; revealed: number }[]
  >([])

  const eligible = players.filter(
    (player) => mode === 'random' || !filters[mode] || player[mode] === filters[mode],
  )
  const question = questions[index]
  const finished = questions.length > 0 && index === questions.length

  function startGame() {
    const round = makeRound(eligible, players, length, difficulty)
    if (!round.length) {
      setError('Not enough published clues or answer options for this selection.')
      return
    }
    setError('')
    const id = crypto.randomUUID()
    setRoundId(id)
    void recordGuessStart(
      id,
      mode,
      mode === 'random' ? 'All' : filters[mode] || 'All',
      difficulty,
    ).catch(() => {})
    setAnswers([])
    setQuestions(round)
    setIndex(0)
    setHintCount(1)
    setAnswer(null)
    setScore(0)
    setCorrect(0)
  }

  // Reward solving with fewer hints. Each question can be answered only once.
  function chooseAnswer(option: string) {
    if (!question || answer !== null) return
    setAnswer(option)
    setAnswers((previous) => [
      ...previous,
      {
        hintIds: question.hints.map((h) => h.id),
        correct: option === question.player.name,
        revealed: hintCount,
      },
    ])
    if (option === question.player.name) {
      setCorrect((value) => value + 1)
      setScore((value) => value + (4 - hintCount) * 100)
    }
  }

  function nextQuestion() {
    if (index + 1 === questions.length)
      void recordGuessResult(
        roundId,
        mode,
        mode === 'random' ? 'All' : filters[mode] || 'All',
        difficulty,
        answers,
      ).catch(() => {})
    setIndex((value) => value + 1)
    setHintCount(1)
    setAnswer(null)
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-5">
      {confirmation}

      <header>
        <p className="text-sm font-semibold text-orange-400">CRICKETIQ GAMES</p>
        <h1 className="text-4xl font-black">Guess the Cricketer</h1>
        <p>
          {new Set(players.map((p) => p.name)).size} players. Three clues. Four options. How well do
          you know cricket?
        </p>
      </header>

      {!questions.length ? (
        <section className={panel + ' space-y-4'}>
          <h2 className="text-xl font-bold">Choose your challenge</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span>Challenge mode</span>
              <select
                className={button + ' block w-full bg-navy-800'}
                value={mode}
                onChange={(event) => setMode(event.target.value as 'random' | Category)}
              >
                <option value="random">Random — all players</option>
                <option value="country">Random by country</option>
                <option value="era">Random by era</option>
              </select>
            </label>
            {categories
              .filter(({ key }) => key === mode)
              .map(({ key, label }) => (
                <label key={key} className="space-y-1">
                  <span>{label}</span>
                  <select
                    className={button + ' block w-full bg-navy-800'}
                    value={filters[key]}
                    onChange={(event) =>
                      setFilters((previous) => ({ ...previous, [key]: event.target.value }))
                    }
                  >
                    <option value="">All {label.toLowerCase()} categories</option>
                    {[...new Set(players.map((player) => player[key]))].sort().map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              ))}
          </div>
          <label className="block">
            Hint level
            <select
              className={button + ' ml-2 bg-navy-800'}
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">Mixed</option>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </label>
          {error && (
            <p role="alert" className="text-status-error">
              {error}
            </p>
          )}
          <label className="block">
            Round length
            <select
              className={button + ' ml-2 bg-navy-800'}
              value={length}
              onChange={(event) => setLength(Number(event.target.value))}
            >
              {[5, 10, 20, 50, 100].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <p>
            {eligible.length} matching players · up to {length} questions with varied clues
          </p>
          <button
            className={button + ' bg-blue-500 font-bold text-white'}
            disabled={
              eligible.filter((p) => p.hints.length >= 3).length === 0 ||
              new Set(players.map((p) => p.name)).size < 4
            }
            onClick={startGame}
          >
            Start challenge
          </button>
        </section>
      ) : finished ? (
        <section className={panel + ' space-y-4 text-center'}>
          <h2 className="text-3xl font-bold">Challenge complete!</h2>
          <p className="text-4xl font-black text-orange-400">{score} points</p>
          <p>
            {correct} / {questions.length} correct ·{' '}
            {Math.round((correct / questions.length) * 100)}% accuracy
          </p>
          <div className="flex justify-center gap-2">
            <button className={button} onClick={startGame}>
              Play again
            </button>
            <button className={button} onClick={() => setQuestions([])}>
              Change categories
            </button>
          </div>
        </section>
      ) : (
        question && (
          <section className={panel + ' space-y-4'}>
            <div className="flex flex-wrap justify-between gap-2">
              <strong>
                Player {index + 1} / {questions.length}
              </strong>
              <strong>
                {score} points · {correct} correct
              </strong>
            </div>
            <progress className="w-full" value={index + 1} max={questions.length} />
            <h2 className="text-xl font-bold">Who am I?</h2>
            {question.hints.slice(0, hintCount).map((hint, i) => (
              <div key={i} className="rounded-lg border border-navy-700 p-3">
                <span className="text-orange-400 font-bold">Hint {i + 1}: </span>
                {hint.hint}
              </div>
            ))}
            <button
              className={button}
              disabled={answer !== null || hintCount === 3}
              onClick={() => setHintCount((value) => value + 1)}
            >
              Reveal next hint ({hintCount}/3)
            </button>
            <p className="text-sm">Available points: {(4 - hintCount) * 100}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {question.options.map((option, i) => (
                <button
                  key={option}
                  disabled={answer !== null}
                  className={
                    button +
                    ' text-left ' +
                    (answer !== null && option === question.player.name
                      ? 'border-green-500 bg-green-900/30'
                      : answer === option
                        ? 'border-red-500 bg-red-900/30'
                        : '')
                  }
                  onClick={() => chooseAnswer(option)}
                >
                  {String.fromCharCode(65 + i)}. {option}
                </button>
              ))}
            </div>
            {answer !== null && (
              <div role="status" className="space-y-2">
                <p className="font-bold">
                  {answer === question.player.name
                    ? 'Correct!'
                    : 'Correct answer: ' + question.player.name}
                </p>
                <p>
                  {question.hints
                    .map((h) => h.hint + (h.explanation ? ' — ' + h.explanation : ''))
                    .join('. ')}
                  .
                </p>
                <button className={button + ' bg-blue-500 text-white'} onClick={nextQuestion}>
                  {index + 1 === questions.length ? 'View results' : 'Next player'}
                </button>
              </div>
            )}
            <button
              className="text-sm cricket-inline-action"
              onClick={async () => {
                if (
                  await ask(
                    'Leave this round?',
                    'You will return to category selection and lose your progress in this round.',
                    'Leave round',
                  )
                )
                  setQuestions([])
              }}
            >
              Exit challenge
            </button>
          </section>
        )
      )}
    </main>
  )
}
