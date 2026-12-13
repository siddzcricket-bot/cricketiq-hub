import { Suspense } from 'react'
import PlaySession from '@/components/quiz/play-session'
import type { RawPlayParams } from '@/features/quiz/play-params'

export const metadata = {
  title: 'Play Quiz',
}

export default function PlayPage({
  searchParams,
}: {
  searchParams: Promise<RawPlayParams>
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Suspense
        fallback={
          <div aria-hidden="true" className="mx-auto max-w-2xl space-y-4">
            <div className="h-4 w-1/3 animate-pulse rounded bg-navy-900" />
            <div className="h-80 animate-pulse rounded-2xl bg-navy-900" />
          </div>
        }
      >
        <PlaySession searchParams={searchParams} />
      </Suspense>
    </div>
  )
}