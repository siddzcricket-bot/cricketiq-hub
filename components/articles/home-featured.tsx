import Link from 'next/link'
import { getPublishedArticles } from '@/features/articles/queries'
import { formatDate } from '@/lib/format-date'

// Loads the newest article. Streamed in by <Suspense> on the homepage.
export default async function HomeFeatured() {
  const [featured] = await getPublishedArticles(7)

  if (!featured) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-navy-700 bg-navy-900 p-8 text-ink-400 lg:col-span-3">
        Articles are coming soon.
      </div>
    )
  }

  return (
    <Link
      href={`/articles/${featured.slug}`}
      className="group flex flex-col justify-end rounded-2xl border border-navy-700 bg-gradient-to-br from-navy-800 to-navy-900 p-8 transition hover:border-blue-500/60 lg:col-span-3"
    >
      <span className="w-fit rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-400">
        Featured · {featured.category}
      </span>
      <h2 className="mt-4 text-2xl font-bold leading-snug group-hover:text-orange-400 sm:text-3xl">
        {featured.title}
      </h2>
      <p className="mt-3 text-ink-400">{featured.summary}</p>
      <p className="mt-6 text-sm text-ink-400">
        {featured.author} · {formatDate(featured.publishedAt)} · {featured.readMinutes} min read
      </p>
    </Link>
  )
}