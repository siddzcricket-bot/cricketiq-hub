import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'About Us', description: 'The smarter side of cricket.' }
const sections = [
  [
    'Who we are',
    'CricketIQ Hub is an independent cricket platform for fans who enjoy exploring the game beyond the scoreboard.',
  ],
  [
    'What you can explore',
    'Read cricket stories, challenge your knowledge in the Quiz Arena, explore cricket calculators, simulate player auctions with friends and organise local tournaments.',
  ],
  [
    'Our goal',
    'Make cricket knowledge and practical tools accessible, engaging and easy to use. We aim to improve the platform through feedback from cricket fans.',
  ],
]
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <Link href="/" className="text-sm text-orange-500 cricket-inline-action">
        CricketIQ Hub
      </Link>
      <h1 className="mt-3 text-4xl font-black sm:text-5xl">About Us</h1>
      <p className="mt-4 text-lg text-ink-400">The smarter side of cricket.</p>
      <div className="mt-8 space-y-6">
        {sections.map(([heading, body]) => (
          <section
            key={heading}
            className="rounded-xl border border-navy-700 bg-navy-900 p-5 sm:p-7"
          >
            <h2 className="text-xl font-bold">{heading}</h2>
            <p className="mt-3 leading-relaxed text-ink-400">{body}</p>
          </section>
        ))}
      </div>
    </article>
  )
}
