import Link from 'next/link'
import { ArrowRight, CalendarClock, Crown, Flame, Shield, Trophy, Zap, Timer, Heart } from 'lucide-react'
import { getQuizOverview } from '@/features/quiz/queries'
import { countQuestions, quizHref, type QuizFilters } from '@/features/quiz/filters'
import QuizSelector from './quiz-selector'
import CountryQuizSelector from './country-quiz-selector'

const FEATURED = [
  { title: 'World Cups', blurb: 'The biggest stage', filters: { subject: 'world-cups' }, icon: Trophy },
  { title: 'IPL', blurb: 'Franchise cricket', filters: { subject: 'ipl' }, icon: Flame },
  { title: 'Test Classics', blurb: 'The longest format', filters: { format: 'test' }, icon: Crown },
  { title: 'Warm-up', blurb: 'For new cricket fans', filters: { difficulty: 'beginner' }, icon: Shield },
] satisfies { title: string; blurb: string; filters: QuizFilters; icon: typeof Trophy }[]

export default async function QuizOverview() {
  const { rows, subjects } = await getQuizOverview()
  const hasQuestions = countQuestions(rows, {}) > 0
  const featured = FEATURED.filter((item) => countQuestions(rows, item.filters) > 0)

  // Never serialize the bank's question counts into the public selector.
  const availability = rows.filter((row) => row.count > 0).map(({ era, format, difficulty, subject, countries }) => ({
    era, format, difficulty, subject, countries,
  }))

  return (
    <div className="space-y-7">
      <section aria-labelledby="start-heading" className="grid gap-3 sm:grid-cols-2">
        <h2 id="start-heading" className="sr-only">Start Playing</h2>
        {hasQuestions ? (
          <Link href={quizHref({}, 10)} className="premium-quiz-card game-launch group flex items-center gap-4 p-4 sm:p-5">
            <span className="premium-module-icon"><Zap size={24} aria-hidden="true" /></span>
            <div className="flex-1">
              <h3 className="text-lg font-bold">Quick Play</h3>
              <p className="mt-1 text-sm text-ink-400">Jump into a mixed cricket quiz.</p>
            </div>
            <ArrowRight size={20} aria-hidden="true" className="game-arrow" />
          </Link>
        ) : (
          <p className="rounded-xl border border-navy-700 p-4 text-ink-400">Quizzes are coming soon.</p>
        )}
        <Link href="/games/daily" className="premium-module game-launch group flex-row items-center gap-4">
          <span className="premium-module-icon premium-module-blue"><CalendarClock size={24} aria-hidden="true" /></span>
          <div className="flex-1">
            <h3 className="text-lg font-bold">Daily Challenge</h3>
            <p className="mt-1 text-sm text-ink-400">Build your streak, one day at a time.</p>
          </div>
          <ArrowRight size={20} aria-hidden="true" className="game-arrow" />
        </Link>
      </section>
      {featured.length > 0 && (
        <section aria-labelledby="featured-heading">
          <div className="premium-section-heading"><h2 id="featured-heading">Popular Categories</h2></div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {featured.map(({ title, blurb, filters, icon: Icon }, index) => (
              <Link key={title} href={quizHref(filters, 10)} className="premium-module game-launch group">
                <span className={'premium-module-icon ' + (index % 2 ? 'premium-module-blue' : '')}>
                  <Icon size={23} aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-xs text-ink-400">{blurb}</p>
                <span className="mt-3 flex items-center gap-1 text-sm font-semibold text-blue-400">Play <ArrowRight size={15} aria-hidden="true" className="game-arrow" /></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {hasQuestions && <>
        <CountryQuizSelector rows={availability} />
        <section className="grid gap-3 sm:grid-cols-2" aria-label="More Game Modes">
          <Link href={quizHref({ mode: 'speed' }, 10)} className="premium-module game-launch flex-row items-center gap-3">
            <span className="premium-module-icon"><Timer size={22} /></span>
            <div><h3 className="font-bold">Speed Challenge</h3><p className="text-xs text-ink-400">10 seconds per question.</p></div>
          </Link>
          <Link href={quizHref({ mode: 'survival' }, 20)} className="premium-module game-launch flex-row items-center gap-3">
            <span className="premium-module-icon premium-module-blue"><Heart size={22} /></span>
            <div><h3 className="font-bold">Survival</h3><p className="text-xs text-ink-400">Three lives. How far can you go?</p></div>
          </Link>
        </section>
        <QuizSelector rows={availability} subjects={subjects} />
      </>}
    </div>
  )
}
