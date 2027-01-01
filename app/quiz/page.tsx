import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import QuizOverview from '@/components/quiz/quiz-overview'
import RecentAttempts from '@/components/quiz/recent-attempts'

function BlockSkeleton({ height }: { height: string }) {
  return <div aria-hidden="true" className={`${height} animate-pulse rounded-xl bg-navy-900`} />
}

export default function QuizPage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-10 px-4 py-8 sm:px-6">
      <header className="premium-home-hero rounded-3xl p-7 sm:p-10">
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Quiz Arena</h1>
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

export const metadata = pageMetadata('/quiz')
