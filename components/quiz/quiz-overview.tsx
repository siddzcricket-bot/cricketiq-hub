import Link from 'next/link'
import { CalendarClock, Zap } from 'lucide-react'
import QuizTile from '@/components/quiz/quiz-tile'
import { getQuizOverview } from '@/features/quiz/queries'
import {
  DIFFICULTIES,
  ERAS,
  FORMATS,
  countQuestions,
  quizHref,
  type QuizFilters,
} from '@/features/quiz/filters'

const FEATURED: { title: string; blurb: string; filters: QuizFilters }[] = [
  {
    title: 'World Cup Challenge',
    blurb: "Questions on men's and women's World Cups and T20 World Cups.",
    filters: { subject: 'world-cups' },
  },
  {
    title: 'IPL Quick Quiz',
    blurb: 'Questions on the Indian Premier League.',
    filters: { subject: 'ipl' },
  },
  {
    title: 'Test Cricket Classics',
    blurb: 'Questions from the longest format.',
    filters: { format: 'test' },
  },
  {
    title: 'Beginner Warm-up',
    blurb: 'A gentle start if you are new to cricket trivia.',
    filters: { difficulty: 'beginner' },
  },
]

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-lg font-bold">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  )
}

export default async function QuizOverview() {
  const { rows, subjects } = await getQuizOverview()
  const total = countQuestions(rows, {})

  if (total === 0) {
    return (
      <div className="rounded-xl border border-navy-700 bg-navy-900 p-10 text-center text-ink-400">
        No quiz questions are published yet. Please check back soon.
      </div>
    )
  }

  const featured = FEATURED.map((item) => ({
    ...item,
    count: countQuestions(rows, item.filters),
  })).filter((item) => item.count > 0)

  return (
    <div className="space-y-12">
      {/* Quick play and daily challenge */}
      <section aria-labelledby="start-heading" className="grid gap-5 md:grid-cols-2">
        <h2 id="start-heading" className="sr-only">
          Start playing
        </h2>

        <Link
          href={quizHref({}, 10)}
          className="group flex items-start gap-4 rounded-xl border border-orange-500/40 bg-navy-900 p-6 transition hover:border-orange-500"
        >
          <Zap className="shrink-0 text-orange-500" size={28} aria-hidden="true" />
          <div>
            <h3 className="text-lg font-bold group-hover:text-orange-400">Quick Play</h3>
            <p className="mt-1 text-sm text-ink-400">
              10 random questions from all {total} in the arena.
            </p>
          </div>
        </Link>

        <div className="flex items-start gap-4 rounded-xl border border-navy-700 bg-navy-900 p-6 opacity-70">
          <CalendarClock className="shrink-0 text-blue-400" size={28} aria-hidden="true" />
          <div>
            <h3 className="text-lg font-bold">
              Daily Challenge{' '}
              <span className="ml-1 rounded-full bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-400">
                Coming soon
              </span>
            </h3>
            <p className="mt-1 text-sm text-ink-400">
              A fresh set of questions every day, with streaks, is planned for a later release.
            </p>
          </div>
        </div>
      </section>

      {/* Featured quizzes */}
      {featured.length > 0 && (
        <section aria-labelledby="featured-heading">
          <h2 id="featured-heading" className="mb-4 text-2xl font-bold">
            Featured quizzes
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((item) => (
              <Link
                key={item.title}
                href={quizHref(item.filters, 10)}
                className="group flex flex-col rounded-xl border border-navy-700 bg-navy-900 p-5 transition hover:-translate-y-0.5 hover:border-blue-500/60"
              >
                <h3 className="font-bold group-hover:text-orange-400">{item.title}</h3>
                <p className="mt-2 text-sm text-ink-400">{item.blurb}</p>
                <p className="mt-auto pt-4 text-xs text-blue-400">
                  {item.count} {item.count === 1 ? 'question' : 'questions'}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Browse */}
      <section aria-labelledby="browse-heading" className="space-y-8">
        <h2 id="browse-heading" className="text-2xl font-bold">
          Browse by category
        </h2>

        <Group title="By era">
          {ERAS.map((era) => (
            <QuizTile
              key={era}
              label={era}
              count={countQuestions(rows, { era })}
              href={quizHref({ era })}
            />
          ))}
        </Group>

        <Group title="By format">
          {FORMATS.map((format) => (
            <QuizTile
              key={format.value}
              label={format.label}
              count={countQuestions(rows, { format: format.value })}
              href={quizHref({ format: format.value })}
            />
          ))}
        </Group>

        <Group title="By subject">
          {subjects.map((subject) => (
            <QuizTile
              key={subject.slug}
              label={subject.name}
              count={countQuestions(rows, { subject: subject.slug })}
              href={quizHref({ subject: subject.slug })}
            />
          ))}
        </Group>

        <Group title="By difficulty">
          {DIFFICULTIES.map((difficulty) => (
            <QuizTile
              key={difficulty.value}
              label={difficulty.label}
              count={countQuestions(rows, { difficulty: difficulty.value })}
              href={quizHref({ difficulty: difficulty.value })}
            />
          ))}
        </Group>
      </section>
    </div>
  )
}
