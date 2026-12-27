import Link from 'next/link'
import AdSlot from '@/components/ads/ad-slot'
import ArticleCard from '@/components/articles/article-card'
import ArticleFilters from '@/components/articles/article-filters'
import ArticlePagination from '@/components/articles/article-pagination'
import { PAGE_SIZE, parseArchiveParams, type RawSearchParams } from '@/features/articles/filters'
import {
  getActiveCategories,
  getArticleArchive,
  getPublicAuthors,
  getTrendingArticles,
} from '@/features/articles/queries'

type Props = {
  searchParams: Promise<RawSearchParams>
}

export default async function ArticleArchive({ searchParams }: Props) {
  const filters = parseArchiveParams(await searchParams)

  const [categories, { articles, total }, authors, trending] = await Promise.all([
    getActiveCategories(),
    getArticleArchive(filters),
    getPublicAuthors(),
    getTrendingArticles(4),
  ])

  return (
    <>
      <div className="mt-8">
        <ArticleFilters filters={filters} categories={categories} authors={authors} />
      </div>

      {trending.length > 0 &&
        !filters.query &&
        !filters.category &&
        !filters.author &&
        filters.page === 1 && (
          <section className="mt-6 rounded-xl border border-navy-700 bg-navy-900 p-4">
            <h2 className="mb-3 text-lg font-bold">Trending · last 7 days</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {trending.map((a) => (
                <Link
                  className="rounded-lg border border-navy-700 p-3 text-sm font-semibold"
                  key={a.id}
                  href={'/articles/' + a.slug}
                >
                  {a.title}
                  <p className="mt-1 text-xs text-ink-400">{a.recentViews} recent views</p>
                </Link>
              ))}
            </div>
          </section>
        )}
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

      {articles.length > 0 && <AdSlot placement="articles" className="mt-8" />}

      <ArticlePagination filters={filters} total={total} pageSize={PAGE_SIZE} />
    </>
  )
}
