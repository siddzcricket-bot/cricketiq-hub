import { Suspense } from 'react'
import ArticleArchive from '@/components/articles/article-archive'
import type { RawSearchParams } from '@/features/articles/filters'

export const metadata = {
  title: 'Articles',
  description: 'Cricket stories, analysis and history from CricketIQ.',
}

type PageProps = {
  searchParams: Promise<RawSearchParams>
}

export default function ArticlesPage({ searchParams }: PageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">Articles</h1>
      <p className="mt-2 text-ink-400">Stories, analysis and cricket history.</p>

      <Suspense
        fallback={
          <div aria-hidden="true" className="mt-8 space-y-6">
            <div className="h-32 animate-pulse rounded-xl bg-navy-900" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
              <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
              <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
            </div>
          </div>
        }
      >
        <ArticleArchive searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
