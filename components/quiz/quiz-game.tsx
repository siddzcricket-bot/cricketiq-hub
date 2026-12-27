'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import {
  saveAttempt,
  submitAnswer,
  type AnswerSuccess,
  type SavedAnswer,
} from '@/features/quiz/actions'
import type { PlayQuestion } from '@/features/quiz/types'

const SECONDS_PER_QUESTION = 20
const LETTERS = ['A', 'B', 'C', 'D']

type SaveStatus = 'idle' | 'saving' | 'saved' | 'guest' | 'error'

function formatTime(totalSeconds: number): string {
  return `${Math.floor(totalSeconds / 60)}m ${totalSeconds % 60}s`
}

export default function QuizGame({ questions }: { questions: PlayQuestion[] }) {
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [result, setResult] = useState<AnswerSuccess | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(0)
  const [finished, setFinished] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')

  // Every answer given so far, sent to the server when the quiz ends.
  const answersRef = useRef<SavedAnswer[]>([])

  const total = questions.length
  const question = questions[index]
  const isLast = index === total - 1

  // The clock runs only while the player is choosing an answer.
  const waiting = !finished && !result && !checking && !error

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setSecondsLeft((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => clearInterval(timer)
  }, [waiting, index])

  const handleAnswer = useCallback(
    async (optionId: number | null) => {
      if (!question || checking || result) return

      setChecking(true)
      setError(null)
      setSelectedId(optionId)

      const response = await submitAnswer(question.id, optionId)
      setChecking(false)

      if (!response.ok) {
        setError(response.error)
        return
      }

      const used = SECONDS_PER_QUESTION - secondsLeft

      // Recorded only after a successful check, so a retry never adds a duplicate.
      answersRef.current.push({ questionId: question.id, optionId, timeMs: used * 1000 })

      setResult(response)
      setTotalSeconds((seconds) => seconds + used)
      if (response.isCorrect) setScore((value) => value + 1)
    },
    [question, checking, result, secondsLeft],
  )

  // Time ran out: count it as an incorrect answer.
  // Scheduled rather than called directly, so the state updates happen outside the effect body.
  useEffect(() => {
    if (!waiting || secondsLeft !== 0) return
    const timeout = setTimeout(() => {
      void handleAnswer(null)
    }, 0)
    return () => clearTimeout(timeout)
  }, [waiting, secondsLeft, handleAnswer])

  async function save() {
    setSaveStatus('saving')
    const response = await saveAttempt(answersRef.current, totalSeconds)

    if (response.ok) setSaveStatus('saved')
    else if (response.reason === 'guest') setSaveStatus('guest')
    else setSaveStatus('error')
  }

  function goNext() {
    if (isLast) {
      setFinished(true)
      void save()
      return
    }
    setIndex((value) => value + 1)
    setSelectedId(null)
    setResult(null)
    setError(null)
    setSecondsLeft(SECONDS_PER_QUESTION)
  }

  // ---------- Results screen ----------
  if (finished) {
    const accuracy = Math.round((score / total) * 100)

    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-navy-700 bg-navy-900 p-8 text-center">
        <h2 className="text-2xl font-extrabold">Quiz complete</h2>
        <p className="mt-6 text-5xl font-extrabold text-orange-500">
          {score} <span className="text-ink-400">/ {total}</span>
        </p>

        <dl className="mt-8 grid grid-cols-2 gap-4 text-sm">
          <div className="rounded-lg bg-navy-950 p-4">
            <dt className="text-ink-400">Accuracy</dt>
            <dd className="mt-1 text-xl font-bold">{accuracy}%</dd>
          </div>
          <div className="rounded-lg bg-navy-950 p-4">
            <dt className="text-ink-400">Time taken</dt>
            <dd className="mt-1 text-xl font-bold">{formatTime(totalSeconds)}</dd>
          </div>
        </dl>

        <div role="status" aria-live="polite" className="mt-6 text-sm text-ink-400">
          {saveStatus === 'saving' && <p>Saving your result…</p>}
          {saveStatus === 'saved' && (
            <p className="text-green-500">Result saved to your history.</p>
          )}
          {saveStatus === 'guest' && (
            <p>
              <Link href="/login" className="text-blue-400 hover:text-blue-300">
                Sign in
              </Link>{' '}
              before your next quiz to save your results.
            </p>
          )}
          {saveStatus === 'error' && (
            <div>
              <p className="text-red-400">Your result could not be saved.</p>
              <button
                type="button"
                onClick={() => void save()}
                className="mt-2 rounded-md border border-navy-700 px-4 py-2 font-semibold text-white transition hover:bg-navy-800"
              >
                Try saving again
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white transition hover:bg-orange-400"
          >
            Play again
          </button>
          <Link
            href="/quiz"
            className="rounded-md border border-navy-700 px-5 py-2.5 font-semibold transition hover:bg-navy-800"
          >
            Back to Quiz Arena
          </Link>
        </div>
      </div>
    )
  }

  // ---------- Question screen ----------
  const progress = ((index + (result ? 1 : 0)) / total) * 100
  const timeLow = secondsLeft <= 5

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between text-sm text-ink-400">
        <span>
          Question {index + 1} of {total}
        </span>
        <span>Score: {score}</span>
      </div>

      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-navy-800"
        role="progressbar"
        aria-label="Quiz progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + (result ? 1 : 0)}
      >
        <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress}%` }} />
      </div>

      <div className="mt-6 rounded-2xl border border-navy-700 bg-navy-900 p-6">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold capitalize text-blue-400">
            {question.difficulty}
          </span>
          <span
            className={`flex items-center gap-1.5 text-sm font-semibold ${
              timeLow ? 'text-orange-500' : 'text-ink-400'
            }`}
          >
            <Clock size={16} aria-hidden="true" />
            {secondsLeft}s
          </span>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy-800" aria-hidden="true">
          <div
            className={`h-full transition-all duration-1000 ease-linear ${
              timeLow ? 'bg-orange-500' : 'bg-blue-400'
            }`}
            style={{ width: `${(secondsLeft / SECONDS_PER_QUESTION) * 100}%` }}
          />
        </div>

        <h2 className="mt-6 text-xl font-bold leading-snug">{question.text}</h2>

        <ul className="mt-6 space-y-3">
          {question.options.map((option, position) => {
            const isCorrect = result?.correctOptionId === option.id
            const isWrongPick = result !== null && selectedId === option.id && !result.isCorrect

            let style = 'border-navy-700 bg-navy-950 hover:border-blue-500/60 hover:bg-navy-800'
            if (result) {
              if (isCorrect) style = 'border-green-500 bg-green-500/10'
              else if (isWrongPick) style = 'border-red-500 bg-red-500/10'
              else style = 'border-navy-700 bg-navy-950 opacity-50'
            } else if (selectedId === option.id) {
              style = 'border-blue-500 bg-navy-800'
            }

            return (
              <li key={option.id}>
                <button
                  type="button"
                  disabled={checking || result !== null || error !== null}
                  onClick={() => void handleAnswer(option.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition ${style}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-navy-800 text-sm font-bold">
                    {LETTERS[position]}
                  </span>
                  <span className="flex-1">{option.text}</span>
                  {isCorrect && (
                    <CheckCircle2
                      size={20}
                      className="text-green-500"
                      aria-label="Correct answer"
                    />
                  )}
                  {isWrongPick && (
                    <XCircle
                      size={20}
                      className="text-red-500"
                      aria-label="Your answer was incorrect"
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-500/50 bg-red-500/10 p-4 text-sm"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void handleAnswer(selectedId)}
              className="mt-3 rounded-md bg-orange-500 px-4 py-2 font-semibold text-white hover:bg-orange-400"
            >
              Try again
            </button>
          </div>
        )}

        <div role="status" aria-live="polite">
          {result && (
            <div className="mt-5 rounded-lg bg-navy-950 p-4">
              <p className={`font-bold ${result.isCorrect ? 'text-green-500' : 'text-red-400'}`}>
                {result.isCorrect
                  ? 'Correct!'
                  : selectedId === null
                    ? "Time's up. The correct answer is highlighted."
                    : 'Not quite. The correct answer is highlighted.'}
              </p>
              {result.explanation && (
                <p className="mt-2 text-sm text-ink-400">{result.explanation}</p>
              )}
            </div>
          )}
        </div>

        {result && (
          <button
            type="button"
            onClick={goNext}
            className="mt-5 w-full rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white transition hover:bg-orange-400"
          >
            {isLast ? 'See results' : 'Next question'}
          </button>
        )}
      </div>
    </div>
  )
}
