'use client'
import { useConfirmation } from '@/components/use-confirmation'

import { useState } from 'react'
import { ArrowRight, Globe, History, Shuffle, SlidersHorizontal } from 'lucide-react'
import { makeRound, type GuessPlayer, type GuessQuestion } from '@/features/games/guess'
import { recordGuessResult, recordGuessStart } from '@/features/games/activity-actions'

type Category = 'country' | 'era'
const modes = [
  { key: 'random', label: 'Quick Play', description: 'A mixed round from all players.', icon: Shuffle },
  { key: 'country', label: 'By Country', description: 'Choose a cricket nation.', icon: Globe },
  { key: 'era', label: 'By Era', description: 'Test a generation of cricket.', icon: History },
] as const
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
  const available = eligible.some(p => p.hints.length >= 3 && p.hints.some(h => !difficulty || h.difficulty === difficulty)) && new Set(players.map(p => p.name)).size >= 4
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

      <header className="arena-hero premium-home-hero rounded-2xl p-4 sm:p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Guess the Cricketer</h1>
        <p className="mt-2 text-ink-400">Three clues. Four options. Identify the player and score more points with fewer clues.</p>
      </header>

      {!questions.length ? (
        <div className="space-y-4">
          <section className="grid gap-3 sm:grid-cols-3" aria-label="Choose Game Mode">
            {modes.map(({key,label,description,icon:Icon}) => (
              <button key={key} type="button" aria-pressed={mode===key} onClick={()=>{setMode(key);setError('')}} className={'premium-module game-launch group text-left '+(mode===key?'ring-2 ring-blue-500':'')}>
                <span className="premium-module-icon"><Icon size={23} /></span>
                <h2 className="mt-3 font-bold">{label}</h2><p className="mt-1 text-sm text-ink-400">{description}</p>
              </button>
            ))}
          </section>
          <section className={panel + ' space-y-4'}>
            {mode!=='random' && <label className="flex flex-col gap-2 font-semibold">
              {mode==='country'?'Country':'Era'}
              <select className="auction-field min-h-11 w-full" value={filters[mode]} onChange={e=>{setFilters(previous=>({...previous,[mode]:e.target.value}));setError('')}}>
                <option value="">Any {mode==='country'?'Country':'Era'}</option>
                {[...new Set(players.map(p=>p[mode]))].filter(Boolean).sort().map(value=><option key={value} value={value}>{value}</option>)}
              </select>
            </label>}
            <details className="quiz-selector rounded-xl border border-navy-700">
              <summary className="flex cursor-pointer list-none items-center gap-2 p-3 font-semibold"><SlidersHorizontal size={18} /> Customize Round</summary>
              <div className="space-y-4 border-t border-navy-700 p-3">
                <label className="flex flex-col gap-2 font-semibold">Hint Difficulty
                  <select className="auction-field min-h-11 w-full" value={difficulty} onChange={e=>{setDifficulty(e.target.value);setError('')}}>
                    <option value="">Mixed</option>{['Easy','Medium','Hard'].map(value=><option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <fieldset><legend className="mb-2 font-semibold">Round Length</legend><div className="flex flex-wrap gap-2">
                  {[5,10,20,50,100].map(value=><button key={value} type="button" aria-pressed={length===value} className="quiz-length rounded-lg border px-4 py-2 text-sm font-semibold" onClick={()=>setLength(value)}>{value} Questions</button>)}
                </div></fieldset>
              </div>
            </details>
            {error && <p role="alert" className="text-status-error">{error}</p>}
            {!available && <p className="text-sm text-ink-400">No playable round for this selection. Try another category.</p>}
            <button className="premium-cta disabled:cursor-not-allowed disabled:opacity-50" disabled={!available} onClick={startGame}>Start Challenge <ArrowRight size={17} /></button>
          </section>
        </div>
      ) : finished ? (
        <section className={panel + ' game-result space-y-4 text-center'}>
          <h2 className="text-3xl font-bold">Challenge complete!</h2>
          <p className="text-4xl font-black text-orange-400">{score} points</p>
          <p>
            {correct} / {questions.length} correct ·{' '}
            {Math.round((correct / questions.length) * 100)}% accuracy
          </p>
          <div className="flex justify-center gap-2">
            <button className={button} onClick={startGame}>
              Play Again
            </button>
            <button className={button} onClick={() => setQuestions([])}>
              Change Categories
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
            <h2 className="text-xl font-bold">Who Am I?</h2>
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
              Reveal Next Hint ({hintCount}/3)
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
              <div role="status" className="answer-reveal space-y-2">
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
              Exit Challenge
            </button>
          </section>
        )
      )}
    </main>
  )
}
