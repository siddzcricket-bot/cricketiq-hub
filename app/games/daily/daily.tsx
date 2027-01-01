'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  startDaily,
  finishDaily,
  dailyRankings,
  type DailyGame,
  type DailyResult,
  type DailyLeaderboards,
} from '@/features/games/activity-actions'
import { panel, button, primary, Metric, Notice } from '@/components/auction/ui'

export default function Daily() {
  const [game, setGame] = useState<DailyGame | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<DailyResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [boards, setBoards] = useState<DailyLeaderboards | null>(null)
  const [week, setWeek] = useState(false)
  const [showReview, setShowReview] = useState(false)
  async function ranks() {
    try {
      setBoards(await dailyRankings())
    } catch {
      /* Rankings remain optional while play is available. */
    }
  }
  async function start() {
    setBusy(true)
    setError('')
    try {
      const g = await startDaily()
      setGame(g)
      setAnswers([])
      setResult(g.result)
      if (!g.result) {
        try {
          const previous = JSON.parse(
            localStorage.getItem('cricketiq-daily-v2-' + g.date) || '[]',
          ) as number[]
          if (
            Array.isArray(previous) &&
            previous.length <= g.questions.length &&
            previous.every((id, i) => g.questions[i]?.options.some((o) => o.id === id))
          )
            setAnswers(previous)
        } catch {
          /* No usable browser progress. */
        }
      }
      void ranks()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  function choose(id: number) {
    if (!game || answers.length >= game.questions.length) return
    const next = [...answers, id]
    setAnswers(next)
    try {
      localStorage.setItem('cricketiq-daily-v2-' + game.date, JSON.stringify(next))
    } catch {
      /* Play works without storage. */
    }
  }
  async function finish() {
    if (!game || busy) return
    setBusy(true)
    setError('')
    try {
      setResult(await finishDaily(game.date, answers))
      void ranks()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const current = game?.questions[answers.length]
  return (
    <div className="space-y-4">
      {error && <Notice error>{error}</Notice>}
      <section className={panel + ' space-y-4'}>
        {!game ? (
          <>
            <h2 className="text-xl font-bold">Today’s Challenge</h2>
            <p className="text-ink-400">
              Everyone gets the same daily set of published CricketIQ questions. New challenge at
              midnight IST.
            </p>
            <button disabled={busy} className={primary} onClick={() => void start()}>
              {busy ? 'Loading today’s challenge…' : 'Start today’s challenge'}
            </button>
            <button className={button + ' ml-2'} onClick={() => void ranks()}>
              Leaderboard
            </button>
          </>
        ) : !game.questions.length ? (
          <>
            <p>No published quiz questions are available for today’s configured challenge yet.</p>
            <button className={button} onClick={() => void start()}>
              Refresh
            </button>
          </>
        ) : result ? (
          <>
            <h2 className="text-3xl font-bold">
              {result.score}/{result.total}
            </h2>
            <p>
              Completed {game.date} · {Math.round((result.score / result.total) * 100)}% accuracy.
              Come back tomorrow.
            </p>
            <button className={button} onClick={() => setShowReview((v) => !v)}>
              {showReview ? 'Hide' : 'Review'} Answers
            </button>
            {showReview &&
              result.answers.map((a, i) => (
                <div key={i} className="border-t border-navy-700 pt-3">
                  <p className="font-semibold">{a.question}</p>
                  <p
                    className={
                      a.selected === a.correct ? 'text-status-success' : 'text-status-error'
                    }
                  >
                    Your answer: {a.options.find((o) => o.id === a.selected)?.text}
                  </p>
                  <p>Correct: {a.options.find((o) => o.id === a.correct)?.text}</p>
                  <p className="text-sm text-ink-400">{a.explanation}</p>
                </div>
              ))}
          </>
        ) : current ? (
          <>
            <p className="text-sm text-ink-400">
              Question {answers.length + 1}/{game.questions.length} · {game.date}
            </p>
            <progress className="w-full" max={game.questions.length} value={answers.length} />
            <h2 className="text-xl font-bold">{current.question}</h2>
            {current.options.map((o) => (
              <button
                className={button + ' w-full justify-start text-left'}
                key={o.id}
                onClick={() => choose(o.id)}
              >
                {o.text}
              </button>
            ))}
          </>
        ) : (
          <>
            <h2 className="font-bold">All Questions Answered</h2>
            <p>Submit to calculate your score and save your result.</p>
            <button className={primary} onClick={() => void finish()} disabled={busy}>
              {busy ? 'Submitting…' : 'Submit answers'}
            </button>
          </>
        )}
      </section>
      {boards && (
        <section className={panel + ' space-y-3'}>
          {boards.signedIn ? (
            <Metric label="Current Daily Streak" value={boards.streak + ' days'} />
          ) : (
            <p className="text-sm text-ink-400">
              <Link className="cricket-inline-action text-blue-400" href="/login?next=/games/daily">
                Sign in
              </Link>{' '}
              to save your score, streak and leaderboard position.
            </p>
          )}
          <div className="flex justify-between items-center gap-3">
            <h2 className="font-bold">Leaderboard</h2>
            <select
              className="auction-field"
              value={week ? 'week' : 'today'}
              onChange={(e) => setWeek(e.target.value === 'week')}
            >
              <option value="today">Today</option>
              <option value="week">This Week</option>
            </select>
          </div>
          {(week ? boards.week : boards.today).map((r, i) => (
            <div key={i} className="flex gap-2 p-2 border-b border-navy-700">
              <b>#{i + 1}</b>
              <span className="grow">{r.name}</span>
              <span>
                {r.score}/{r.total} · {r.days} day(s)
              </span>
            </div>
          ))}
          {!(week ? boards.week : boards.today).length && (
            <p className="text-ink-400">No completed signed-in attempts yet.</p>
          )}
          <button className={button} onClick={() => void ranks()}>
            Refresh Rankings
          </button>
        </section>
      )}
    </div>
  )
}
