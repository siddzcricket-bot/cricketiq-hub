import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import { JsonLd } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import Link from 'next/link'
import { Calculator, Gamepad2 } from 'lucide-react'
import HomeFeatured from '@/components/articles/home-featured'
import HomeLatest from '@/components/articles/home-latest'
import AdSlot from '@/components/ads/ad-slot'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-10">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': SITE_URL + '/#organization',
              name: 'CricketIQ',
              url: SITE_URL,
            },
            {
              '@type': 'WebSite',
              '@id': SITE_URL + '/#website',
              name: 'CricketIQ',
              url: SITE_URL,
              publisher: { '@id': SITE_URL + '/#organization' },
            },
          ],
        }}
      />
      {/* Hero: static, shown immediately */}
      <section
        aria-labelledby="hero-heading"
        className="cricket-hero grid gap-8 rounded-3xl p-6 lg:grid-cols-5"
      >
        <div className="flex flex-col justify-center lg:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">
            The smarter side of cricket
          </p>
          <h1 id="hero-heading" className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">
            Stories. Quizzes. Analytics. <span className="text-blue-400">Cricket Calculators.</span>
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

        {/* Featured article: streamed from the database */}
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="h-64 animate-pulse rounded-2xl bg-navy-900 lg:col-span-3"
            />
          }
        >
          <HomeFeatured />
        </Suspense>
      </section>

      <AdSlot placement="home" />

      {/* Latest articles: streamed from the database */}
      <Suspense
        fallback={
          <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
            <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
            <div className="h-48 animate-pulse rounded-xl bg-navy-900" />
          </div>
        }
      >
        <HomeLatest />
      </Suspense>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ['Tournament manager', '/tournaments', 'Fixtures, scores and points tables'],
          ['Cricket calculators', '/calculators', 'NRR, run rates and more'],
          ['Daily challenge', '/games/daily', 'Ten questions'],
          ['Guess the cricketer', '/games/guess', 'Progressive clues'],
          ['Auction simulator', '/games/auction', 'Build a squad'],
          ['On this day', '/history', 'Cricket history'],
        ].map(([name, href, desc]) => (
          <Link
            key={href}
            href={href}
            className="rounded-xl border border-navy-700 bg-navy-900 p-5 hover:border-orange-500"
          >
            <h2 className="text-xl font-bold text-blue-400">{name}</h2>
            <p className="text-ink-400">{desc}</p>
          </Link>
        ))}
      </section>

      {/* Modules: static */}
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

export const metadata = pageMetadata('/')
