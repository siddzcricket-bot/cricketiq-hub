import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import ArticleCard from '@/components/articles/article-card'
import { getPublishedArticles } from '@/features/articles/queries'

// Loads the next six articles after the featured one. Streamed in by <Suspense>.
export default async function HomeLatest() {
  const [, ...rest] = await getPublishedArticles(7)
  const latest = rest.slice(0, 6)

  if (latest.length === 0) return null

  return (
    <section aria-labelledby="latest-heading">
      <div className="mb-6 flex items-end justify-between">
        <h2 id="latest-heading" className="text-2xl font-bold">
          Latest articles
        </h2>
        <Link href="/articles" className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300">
          View all <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {latest.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>
    </section>
  )
}