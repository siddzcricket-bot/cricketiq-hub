import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import { JsonLd } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import Link from 'next/link'
import {
  ArrowDownRight,
  ArrowRight,
  Calculator,
  CalendarDays,
  Gamepad2,
  Gavel,
  History,
  Target,
  Trophy,
} from 'lucide-react'
import HomeFeatured from '@/components/articles/home-featured'
import HomeLatest from '@/components/articles/home-latest'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-4 sm:px-6 sm:py-6">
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
      <section
        aria-labelledby="hero-heading"
        className="premium-home-hero grid gap-3 rounded-[20px] p-2.5 sm:p-3 lg:grid-cols-12"
      >
        <div className="relative flex min-h-[190px] flex-col justify-center overflow-hidden rounded-[16px] px-4 py-5 sm:px-6 lg:col-span-5">
          <p className="text-sm font-semibold tracking-wide text-orange-400">
            The smarter side of cricket
          </p>
          <h1
            id="hero-heading"
            className="mt-3 max-w-xl text-[clamp(1.8rem,3.4vw,2.75rem)] font-extrabold leading-[1.08] tracking-[-0.055em]"
          >
            Cricket, beyond <span className="text-blue-400">the score.</span>
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-400">
            Stories, quizzes, analytics and cricket tools. Everything for the curious cricket fan.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/quiz" className="premium-cta">
              <Gamepad2 size={19} aria-hidden="true" /> Play Quiz Arena{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/articles" className="premium-secondary">
              Read articles <ArrowDownRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="min-h-[245px] animate-pulse rounded-2xl bg-navy-800 lg:col-span-7"
            />
          }
        >
          <HomeFeatured />
        </Suspense>
      </section>

      <section aria-labelledby="explore-heading">
        <div className="premium-section-heading">
          <h2 id="explore-heading">Explore CricketIQ</h2>
          <Link href="/games" className="premium-text-link">
            All games <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { name: 'Quiz Arena', href: '/quiz', desc: 'Test your knowledge', icon: Trophy },
            {
              name: 'Daily challenge',
              href: '/games/daily',
              desc: 'A fresh daily quiz',
              icon: CalendarDays,
            },
            {
              name: 'Guess the cricketer',
              href: '/games/guess',
              desc: 'Progressive clues',
              icon: Target,
            },
            {
              name: 'Auction simulator',
              href: '/games/auction',
              desc: 'Build a squad',
              icon: Gavel,
            },
            {
              name: 'Cricket calculators',
              href: '/calculators',
              desc: 'NRR, DLS and more',
              icon: Calculator,
            },
            { name: 'On this day', href: '/history', desc: 'Cricket history', icon: History },
          ].map(({ name, href, desc, icon: Icon }, index) => (
            <Link key={href} href={href} className="premium-module group">
              <span className={'premium-module-icon ' + (index % 2 ? 'premium-module-blue' : '')}>
                <Icon size={23} aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-[15px] font-bold leading-snug">{name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-400">{desc}</p>
              <ArrowRight
                className="mt-auto pt-3 text-ink-400 group-hover:text-orange-400"
                size={28}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* Latest articles: streamed from the database */}
      <Suspense
        fallback={
          <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-36 animate-pulse rounded-xl bg-navy-900" />
            <div className="h-36 animate-pulse rounded-xl bg-navy-900" />
            <div className="h-36 animate-pulse rounded-xl bg-navy-900" />
          </div>
        }
      >
        <HomeLatest />
      </Suspense>

      <section aria-labelledby="play-heading" className="premium-home-hero rounded-2xl p-4 sm:p-5">
        <div className="premium-section-heading">
          <h2 id="play-heading">Run your own tournament</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/tournaments" className="premium-module flex-row items-center gap-4">
            <span className="premium-module-icon">
              <Trophy size={25} aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-bold">Tournament manager</h3>
              <p className="mt-1 text-sm text-ink-400">Fixtures, results and points tables.</p>
            </div>
            <ArrowRight className="ml-auto" size={20} aria-hidden="true" />
          </Link>
          <Link href="/dls" className="premium-module flex-row items-center gap-4">
            <span className="premium-module-icon premium-module-blue">
              <Calculator size={25} aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-bold">DLS Calculator</h3>
              <p className="mt-1 text-sm text-ink-400">
                Educational estimates for revised targets.
              </p>
            </div>
            <ArrowRight className="ml-auto" size={20} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}

export const metadata = pageMetadata('/')
