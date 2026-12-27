import { Suspense } from 'react'
import QuizOverview from '@/components/quiz/quiz-overview'
import RecentAttempts from '@/components/quiz/recent-attempts'

export const metadata = {
  title: 'Quiz Arena',
  description: 'Timed cricket trivia by era, format, subject and difficulty.',
}

function BlockSkeleton({ height }: { height: string }) {
  return <div aria-hidden="true" className={`${height} animate-pulse rounded-xl bg-navy-900`} />
}

export default function QuizPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10">
      <header>
        <h1 className="text-3xl font-extrabold">Quiz Arena</h1>
        <p className="mt-2 text-ink-400">
          Timed cricket trivia. Pick a category, or jump straight into Quick Play.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="space-y-6">
            <BlockSkeleton height="h-28" />
            <BlockSkeleton height="h-40" />
            <BlockSkeleton height="h-64" />
          </div>
        }
      >
        <QuizOverview />
      </Suspense>

      <Suspense fallback={<BlockSkeleton height="h-32" />}>
        <RecentAttempts />
      </Suspense>
    </div>
  )
}
