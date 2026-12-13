import Link from 'next/link'
import ArticleCard from '@/components/articles/article-card'
import ArticleFilters from '@/components/articles/article-filters'
import ArticlePagination from '@/components/articles/article-pagination'
import {
  PAGE_SIZE,
  parseArchiveParams,
  type RawSearchParams,
} from '@/features/articles/filters'
import { getActiveCategories, getArticleArchive } from '@/features/articles/queries'

type Props = {
  searchParams: Promise<RawSearchParams>
}

export default async function ArticleArchive({ searchParams }: Props) {
  const filters = parseArchiveParams(await searchParams)

  const [categories, { articles, total }] = await Promise.all([
    getActiveCategories(),
    getArticleArchive(filters),
  ])

  return (
    <>
      <div className="mt-8">
        <ArticleFilters filters={filters} categories={categories} />
      </div>

      <p className="mt-6 text-sm text-ink-400" aria-live="polite">
        {total} {total === 1 ? 'article' : 'articles'} found
      </p>

      {articles.length === 0 ? (
        <div className="mt-6 rounded-xl border border-navy-700 bg-navy-900 p-10 text-center text-ink-400">
          No articles match these filters. Try a different search, or{' '}
          <Link href="/articles" className="text-blue-400 hover:text-blue-300">
            reset the filters
          </Link>
          .
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}

      <ArticlePagination filters={filters} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}