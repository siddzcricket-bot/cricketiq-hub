import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import { JsonLd } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import Link from '@/components/ui/press-link'
import {
  ArrowRight,
  Calculator,
  CalendarDays,
  Gavel,
  History,
  Target,
  Trophy,
  Users,
} from 'lucide-react'
import HomeFeatured from '@/components/articles/home-featured'
import HomeLatest from '@/components/articles/home-latest'
import BentoTile from '@/components/ui/bento-tile'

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
        className="cricket-hero home-intro mx-auto grid w-full gap-8 rounded-3xl p-6 lg:grid-cols-5"
      >
        <div className="flex min-w-0 flex-col justify-center lg:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-500">
            The smarter side of cricket
          </p>
          <h1 id="hero-heading" className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">
            Stories. Quizzes. Analytics. <span className="gradient-accent">Cricket Calculators.</span>
          </h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/quiz"
              motion="button"
              className="rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white transition hover:bg-orange-400"
            >
              Play the Quiz Arena
            </Link>
            <Link
              href="/articles"
              motion="button"
              className="rounded-md border border-navy-700 px-5 py-2.5 font-semibold transition hover:bg-navy-800"
            >
              Read Articles
            </Link>
          </div>
        </div>
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="home-featured-carousel animate-pulse rounded-2xl bg-navy-900 lg:col-span-3"
            />
          }
        >
          <HomeFeatured />
        </Suspense>
      </section>

      <section aria-labelledby="explore-heading">
        <div className="premium-section-heading">
          <h2 id="explore-heading">Explore CricketIQ</h2>
          <Link href="/games" motion="link" className="premium-text-link">
            All games <ArrowRight size={16} />
          </Link>
        </div>
        <div className="home-bento">
          {[
            { name: 'Quiz Arena', href: '/quiz', desc: 'Test your knowledge', icon: Trophy },
            {
              name: 'Daily Challenge',
              href: '/games/daily',
              desc: 'A fresh daily quiz',
              icon: CalendarDays,
            },
            {
              name: 'Guess the Cricketer',
              href: '/games/guess',
              desc: 'Progressive clues',
              icon: Target,
            },
            { name: 'Friendly Challenge', href: '/games/friends', desc: 'Invite your friends', icon: Users },
            {
              name: 'Auction Simulator',
              href: '/games/auction',
              desc: 'Build a squad',
              icon: Gavel,
            },
            {
              name: 'Cricket Calculators',
              href: '/calculators',
              desc: 'NRR, DLS and more',
              icon: Calculator,
            },
            { name: 'On This Day', href: '/history', desc: 'Cricket history', icon: History },
          ].map(({ name, href, desc, icon: Icon }, index) => (
            <BentoTile key={href} href={href} name={name} desc={desc} game={href.startsWith('/games') || href === '/quiz'} className={"premium-module group home-bento-card " + (index === 0 ? "bento-feature" : "")}>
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
            </BentoTile>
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
          <h2 id="play-heading">Run Your Own Tournament</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/tournaments" motion="card" className="premium-module flex-row items-center gap-4">
            <span className="premium-module-icon">
              <Trophy size={25} aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-bold">Tournament Manager</h3>
              <p className="mt-1 text-sm text-ink-400">Fixtures, results and points tables.</p>
            </div>
            <ArrowRight className="ml-auto" size={20} aria-hidden="true" />
          </Link>
          <Link href="/dls" motion="card" className="premium-module flex-row items-center gap-4">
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
