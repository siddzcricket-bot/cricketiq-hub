import { Suspense } from 'react'
import { connection } from 'next/server'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { analyticsDates } from '@/features/contributor/data'
import { panel, field, primary, Metric } from '@/components/auction/ui'
type Analytics = {
  quizAttempts: number
  quizUsers: number
  quizAccuracy: number
  guessStarted: number
  guessRounds: number
  guessUsers: number
  guessHints: number
  guessAccuracy: number
  dailyStarted: number
  dailyCompleted: number
  dailyUsers: number
  hardQuestions: { id: number; title: string; attempts: number; accuracy: number }[]
  categories: { name: string; answers: number }[]
  guessCategories: { mode: string; selection: string; rounds: number }[]
  guessPlayers: { name: string; country: string; answers: number; hints: number }[]
}
async function Content({
  params,
}: {
  params: Promise<{ from?: string; to?: string; sort?: string; search?: string }>
}) {
  await connection()
  const { supabase } = await requireAdmin(),
    p = await params,
    { from, to } = analyticsDates(p.from, p.to)
  const { data, error } = await supabase.rpc('admin_game_analytics', { p_from: from, p_to: to })
  if (error)
    return (
      <p className={panel + ' text-status-error'} role="alert">
        {error.message} · Check migration 0022.
      </p>
    )
  const d = data as Analytics
  const questions = d.hardQuestions
    .filter((q) => !p.search || q.title.toLowerCase().includes(p.search.toLowerCase()))
    .sort((a, b) =>
      p.sort === 'most'
        ? b.attempts - a.attempts
        : p.sort === 'high'
          ? b.accuracy - a.accuracy
          : a.accuracy - b.accuracy,
    )
  const groups = [
    [
      'Quiz Arena',
      [
        ['Completed attempts', d.quizAttempts],
        ['Active players', d.quizUsers],
        ['Accuracy', d.quizAccuracy + '%'],
      ],
    ],
    [
      'Guess the Player',
      [
        ['Started rounds', d.guessStarted],
        ['Completed rounds', d.guessRounds],
        [
          'Completion rate',
          (d.guessStarted ? Math.round((100 * d.guessRounds) / d.guessStarted) : 0) + '%',
        ],
        ['Active players', d.guessUsers],
        ['Average revealed hints', d.guessHints],
        ['Reported accuracy', d.guessAccuracy + '%'],
      ],
    ],
    [
      'Daily Challenge',
      [
        ['Started', d.dailyStarted],
        ['Completed', d.dailyCompleted],
        ['Active players', d.dailyUsers],
        [
          'Completion rate',
          (d.dailyStarted ? Math.round((100 * d.dailyCompleted) / d.dailyStarted) : 0) + '%',
        ],
      ],
    ],
  ] as const
  return (
    <div className="space-y-4">
      <form className={panel + ' flex flex-wrap gap-3 items-end'}>
        <label>
          From (IST)
          <input type="date" name="from" className={field + ' block'} defaultValue={from} />
        </label>
        <label>
          To (IST)
          <input type="date" name="to" className={field + ' block'} defaultValue={to} />
        </label>
        <label>
          Question search
          <input name="search" className={field + ' block'} defaultValue={p.search ?? ''} />
        </label>
        <label>
          Question sort
          <select className={field + ' block'} name="sort" defaultValue={p.sort ?? 'low'}>
            <option value="low">Lowest accuracy</option>
            <option value="high">Highest accuracy</option>
            <option value="most">Most attempts</option>
          </select>
        </label>
        <button className={primary}>Apply</button>
      </form>
      <p className="text-sm text-ink-400">
        Signed-in activity only. Quiz results use existing saved attempts; Daily and Guess tracking
        starts after migration. Guess round statistics are client-reported and indicative, not
        authoritative scores. No guest tracking.
      </p>
      {groups.map(([heading, items]) => (
        <section className="space-y-2" key={heading}>
          <h2 className="text-xl font-bold">{heading}</h2>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            {items.map(([l, v]) => (
              <Metric key={l} label={l} value={v} />
            ))}
          </div>
        </section>
      ))}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panel + ' space-y-3'}>
          <h2 className="font-bold">Quiz category reach</h2>
          {d.categories.map((r, i) => (
            <div key={i} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>{r.name}</span>
                <span>{r.answers}</span>
              </div>
              <progress
                className="w-full"
                max={Math.max(1, ...d.categories.map((x) => x.answers))}
                value={r.answers}
              />
            </div>
          ))}
          {!d.categories.length && <p className="text-ink-400">No data in this period.</p>}
        </section>
        <section className={panel + ' space-y-3'}>
          <h2 className="font-bold">Popular Guess modes</h2>
          {d.guessCategories.map((r, i) => (
            <div key={i} className="flex justify-between border-b border-navy-700 p-2">
              <span>
                {r.mode} · {r.selection}
              </span>
              <span>{r.rounds} rounds</span>
            </div>
          ))}
          {!d.guessCategories.length && <p className="text-ink-400">No completed rounds.</p>}
        </section>
      </div>
      <section className={panel + ' space-y-3'}>
        <h2 className="font-bold">Question accuracy review</h2>
        <p className="text-xs text-ink-400">
          Up to 30 lowest-accuracy questions in this period; search and sort within the results.
          Low-attempt questions may be noisy.
        </p>
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th>Question</th>
                <th>Attempts</th>
                <th>Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((r) => (
                <tr className="border-b border-navy-700" key={r.id}>
                  <td className="p-2">
                    <Link
                      className="text-blue-400 cricket-inline-action"
                      href={'/admin/quiz/' + r.id + '/edit'}
                    >
                      {r.title}
                    </Link>
                  </td>
                  <td>{r.attempts}</td>
                  <td>{r.accuracy}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!questions.length && <p className="text-ink-400">No matching results.</p>}
      </section>
      <section className={panel + ' space-y-3'}>
        <h2 className="font-bold">Player hint usage</h2>
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th>Player</th>
                <th>Country</th>
                <th>Responses</th>
                <th>Mean hints</th>
              </tr>
            </thead>
            <tbody>
              {d.guessPlayers.map((r) => (
                <tr key={r.name + r.country} className="border-b border-navy-700">
                  <td className="p-2">{r.name}</td>
                  <td>{r.country}</td>
                  <td>{r.answers}</td>
                  <td>{r.hints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!d.guessPlayers.length && <p className="text-ink-400">No hint usage recorded yet.</p>}
      </section>
    </div>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; sort?: string; search?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl p-5 space-y-4">
      <Link href="/admin" className="text-blue-400 cricket-inline-action">
        ← Admin dashboard
      </Link>
      <h1 className="text-3xl font-black">Quiz &amp; Game Analytics</h1>
      <Suspense fallback={<p>Loading analytics…</p>}>
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
