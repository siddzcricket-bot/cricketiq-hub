import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Disclaimer',
  description: 'Independent cricket content and simulation tools.',
}
const sections = [
  [
    'Independent platform',
    'CricketIQ Hub is not affiliated with or endorsed by the BCCI, ICC, IPL or any cricket franchise. Names and marks belong to their respective owners.',
  ],
  [
    'Accuracy and availability',
    'Articles, quizzes, statistics and tools may contain errors or outdated information. Verify important information with official cricket sources.',
  ],
  [
    'Calculators and match results',
    'DLS and other calculator outputs are estimates for educational and recreational use, not official match determinations. Tournament organisers should verify scores, standings and competition rules independently.',
  ],
  [
    'Auction simulator',
    'Auction budgets, bids and player purchases are simulated and do not represent real contracts, payments or official auction outcomes. Simulator rules may differ from official rules.',
  ],
  [
    'User content and external links',
    'Room hosts are responsible for information they enter and for obtaining permission to share it. External websites have their own terms and privacy practices.',
  ],
]
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <Link href="/" className="text-sm text-orange-500 cricket-inline-action">
        CricketIQ Hub
      </Link>
      <h1 className="mt-3 text-4xl font-black sm:text-5xl">Disclaimer</h1>
      <p className="mt-4 text-lg text-ink-400">Independent cricket content and simulation tools.</p>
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
      <Link href="/contact-us" className="mt-6 inline-block text-orange-500 cricket-inline-action">
        Contact Us
      </Link>
    </article>
  )
}
