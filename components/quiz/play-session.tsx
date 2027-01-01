import Link from 'next/link'
import QuizGame from '@/components/quiz/quiz-game'
import { parsePlayParams, type RawPlayParams } from '@/features/quiz/play-params'
import { getPlayQuestions } from '@/features/quiz/play-queries'

function Message({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-navy-700 bg-navy-900 p-10 text-center">
      <p className="text-ink-400">{text}</p>
      <Link
        href="/quiz"
        className="mt-6 inline-block rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white hover:bg-orange-400"
      >
        Back to Quiz Arena
      </Link>
    </div>
  )
}

export default async function PlaySession({
  searchParams,
}: {
  searchParams: Promise<RawPlayParams>
}) {
  const filters = parsePlayParams(await searchParams)

  if (!filters) {
    return <Message text="This quiz link is not valid." />
  }

  const questions = await getPlayQuestions(filters)

  if (questions.length === 0) {
    return <Message text="No questions are available for this quiz yet." />
  }

  return <QuizGame questions={questions} mode={filters.mode} country={filters.country} />
}
