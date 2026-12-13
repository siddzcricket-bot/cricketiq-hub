import Link from 'next/link'
import { ArrowRight, Calculator, Gamepad2 } from 'lucide-react'
import ArticleCard from '@/components/articles/article-card'
import { sampleArticles } from '@/features/articles/sample-articles'
import { formatDate } from '@/lib/format-date'

export default function HomePage() {
  const featured = sampleArticles.find((article) => article.isFeatured) ?? sampleArticles[0]
  const latest = sampleArticles.filter((article) => article.id !== featured.id)

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-10">
      {/* Hero */}
      <section aria-labelledby="hero-heading" className="grid gap-8 lg:grid-cols-5">
        <div className="flex flex-col justify-center lg:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">
            The smarter side of cricket
          </p>
          <h1 id="hero-heading" className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">
            Stories. Quizzes. Analytics. <span className="text-blue-400">Cricket Tools.</span>
          </h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/quiz"
              className="rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white transition hover:bg-orange-400"
            >
              Play the Quiz Arena
            </Link>
            <Link
              href="/articles"
              className="rounded-md border border-navy-700 px-5 py-2.5 font-semibold transition hover:bg-navy-800"
            >
              Read articles
            </Link>
          </div>
        </div>

        {/* Featured article */}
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
      </section>

      {/* Latest articles */}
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

      {/* Modules */}
      <section aria-labelledby="play-heading">
        <h2 id="play-heading" className="mb-6 text-2xl font-bold">
          Play and explore
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Link
            href="/quiz"
            className="group flex items-start gap-4 rounded-xl border border-navy-700 bg-navy-900 p-6 transition hover:border-orange-500/60"
          >
            <Gamepad2 className="shrink-0 text-orange-500" size={28} aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold group-hover:text-orange-400">Cricket Quiz Arena</h3>
              <p className="mt-1 text-sm text-ink-400">
                Timed multiple-choice questions by era, format and difficulty.
              </p>
            </div>
          </Link>
          <Link
            href="/dls"
            className="group flex items-start gap-4 rounded-xl border border-navy-700 bg-navy-900 p-6 transition hover:border-blue-500/60"
          >
            <Calculator className="shrink-0 text-blue-400" size={28} aria-hidden="true" />
            <div>
              <h3 className="text-lg font-bold group-hover:text-blue-300">DLS Calculator</h3>
              <p className="mt-1 text-sm text-ink-400">
                Educational estimates for revised targets. Not an official DLS calculation.
              </p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  )
}