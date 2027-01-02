import { Suspense } from 'react'
import ArticleArchive from '@/components/articles/article-archive'
import type { RawSearchParams } from '@/features/articles/filters'

import { pageMetadata } from '@/features/seo/catalog'
import { parseArchiveParams } from '@/features/articles/filters'

export async function generateMetadata({ searchParams }: PageProps) {
  const filters = parseArchiveParams(await searchParams)
  const filtered = Boolean(
    filters.query ||
      filters.category ||
      filters.author ||
      filters.format ||
      filters.from ||
      filters.to ||
      filters.sort !== 'newest',
  )
  const path =
    filters.category &&
    !filters.query &&
    !filters.author &&
    !filters.format &&
    !filters.from &&
    !filters.to
      ? '/articles/category/' + encodeURIComponent(filters.category)
      : '/articles'
  return {
    ...pageMetadata(path + (!filtered && filters.page > 1 ? '?page=' + filters.page : '')),
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  }
}

type PageProps = {
  searchParams: Promise<RawSearchParams>
}

export default function ArticlesPage({ searchParams }: PageProps) {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
      <header className="editorial-hero premium-home-hero rounded-2xl p-4 sm:p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Articles</h1>
        <p className="mt-3 text-ink-400">Stories, analysis and cricket history.</p>
      </header>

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
