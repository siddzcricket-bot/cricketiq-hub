import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format-date'

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '–'
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export default async function RecentAttempts() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const shell = (content: React.ReactNode) => (
    <section aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="mb-4 text-2xl font-bold">
        Your recent results
      </h2>
      {content}
    </section>
  )

  if (!user) {
    return shell(
      <p className="rounded-xl border border-navy-700 bg-navy-900 p-6 text-sm text-ink-400">
        <Link href="/login" className="text-blue-400 hover:text-blue-300">
          Sign in
        </Link>{' '}
        to save your scores and see your quiz history here. You can still play as a guest.
      </p>,
    )
  }

  const { data, error } = await supabase
    .from('quiz_attempts')
    .select('id, score, total_questions, time_taken_seconds, finished_at')
    .not('finished_at', 'is', null)
    .order('finished_at', { ascending: false })
    .limit(5)

  if (error) {
    return shell(
      <p className="rounded-xl border border-navy-700 bg-navy-900 p-6 text-sm text-ink-400">
        Your results could not be loaded right now.
      </p>,
    )
  }

  if (!data || data.length === 0) {
    return shell(
      <p className="rounded-xl border border-navy-700 bg-navy-900 p-6 text-sm text-ink-400">
        No quizzes played yet. Your results will appear here.
      </p>,
    )
  }

  return shell(
    <ul className="divide-y divide-navy-700 rounded-xl border border-navy-700 bg-navy-900">
      {data.map((attempt) => (
        <li
          key={attempt.id}
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
        >
          <span className="font-semibold">
            {attempt.score} / {attempt.total_questions}
            <span className="ml-2 font-normal text-ink-400">
              ({Math.round((attempt.score / attempt.total_questions) * 100)}%)
            </span>
          </span>
          <span className="text-ink-400">
            {formatDuration(attempt.time_taken_seconds)} ·{' '}
            {formatDate(attempt.finished_at as string)}
          </span>
        </li>
      ))}
    </ul>,
  )
}
