import Link from 'next/link'
import { PersonalHome } from '@/components/personalization/experience'
import ArticleCard from '@/components/articles/article-card'
import {
  getHomeArticles,
  getActiveCategories,
  getPopularAuthors,
} from '@/features/articles/queries'
import { historyForDate, todayInIndia } from '@/features/history/data'
import EventCard from '@/components/history/event-card'
import { connection } from 'next/server'
export default async function HomeLatest() {
  await connection()
  const [[latest, trending], events, categories, authors] = await Promise.all([
    getHomeArticles(),
    historyForDate(todayInIndia()),
    getActiveCategories(),
    getPopularAuthors(),
  ])
  return (
    <div className="space-y-8">
      {trending.length > 0 && (
        <section>
          <div className="premium-section-heading">
            <h2 className="text-2xl font-bold">Trending Articles</h2>
            <Link className="premium-text-link" href="/articles?sort=views">
              More articles →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {trending.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}
      <section>
        <div className="premium-section-heading">
          <h2 className="text-2xl font-bold">Latest Articles</h2>
          <Link className="premium-text-link" href="/articles">
            View all →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {latest.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
        {!latest.length && <p className="text-ink-400">Articles coming soon.</p>}
      </section>
      <PersonalHome stories={[...new Map([...latest, ...trending].map(a => [a.slug, { slug: a.slug, title: a.title, category: a.category }])).values()]} categories={categories.map(c => ({ slug: c.slug, name: c.name }))} />
      <section>
        <div className="premium-section-heading">
          <h2 className="text-2xl font-bold">On This Day in Cricket</h2>
          <Link className="premium-text-link" href="/history">
            Explore history →
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {events.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
        {!events.length && (
          <p className="rounded-xl border border-navy-700 bg-navy-900 p-5 text-ink-400">
            No published events for today yet. Browse other dates in Cricket History.
          </p>
        )}
      </section>
      <section>
        <h2 className="premium-section-title mb-5">Explore by Category</h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link className="auction-button" href={'/articles/category/' + c.slug} key={c.slug}>
              {c.name}
            </Link>
          ))}
        </div>
      </section>
      {authors.length > 0 && (
        <section>
          <h2 className="premium-section-title mb-5">Popular Contributors</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {authors.slice(0, 6).map((a) => (
              <Link
                href={'/authors/' + a.user_id}
                key={a.user_id}
                className="interactive-card rounded-xl border border-navy-700 bg-navy-900 p-4"
              >
                <b>{a.name}</b>
                <p className="line-clamp-2 text-sm text-ink-400">{a.bio}</p>
                <p className="mt-2 text-xs text-ink-400">
                  {a.articles} articles
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
