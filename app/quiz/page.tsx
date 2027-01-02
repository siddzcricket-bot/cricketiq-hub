import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import Link from 'next/link'
import QuizOverview from '@/components/quiz/quiz-overview'
import RecentAttempts from '@/components/quiz/recent-attempts'

function BlockSkeleton({ height }: { height: string }) {
  return <div aria-hidden="true" className={`${height} animate-pulse rounded-xl bg-navy-900`} />
}

export default function QuizPage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-5 sm:px-6">
      <header className="arena-hero premium-home-hero rounded-2xl p-4 sm:p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Quiz Arena</h1>
        <p className="mt-2 text-ink-400">
          Choose your challenge and test your cricket knowledge.
        </p>
        <Link href="/games/friends" className="mt-3 inline-block rounded-lg bg-orange-500 px-4 py-2 font-bold text-white">Friendly Challenge</Link>
      </header>

      <Suspense
        fallback={
          <div className="space-y-6">
            <BlockSkeleton height="h-28" />
            <BlockSkeleton height="h-40" />
            <BlockSkeleton height="h-28" />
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
