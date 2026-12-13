import type { Metadata } from 'next'
import Link from 'next/link'
import CricketCalculators from './calculators'

export const metadata: Metadata = {
  title: 'Cricket Calculators',
  description:
    'Run rate, required rate, net run rate, batting and bowling averages, strike rate and economy.',
}

const relatedTools = [
  {
    href: '/tournaments',
    title: 'Tournament manager',
    description: 'Fixtures, scores and points tables for your league.',
  },
  {
    href: '/dls',
    title: 'DLS calculator',
    description: 'Educational estimate of revised targets for rain-affected matches.',
  },
]

export default function CalculatorsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <header className="space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-orange-500">Tools</p>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Cricket Calculators</h1>
        <p className="max-w-3xl text-ink-400">
          Quick cricket maths for run rates, net run rate and player averages. Enter overs in
          cricket notation: 12.3 means 12 overs and 3 balls.
        </p>
      </header>

      <CricketCalculators />

      <section className="space-y-4" aria-labelledby="related-tools">
        <h2 id="related-tools" className="text-xl font-bold">
          Related tools
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {relatedTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="rounded-xl border border-navy-700 bg-navy-900 p-5 transition hover:border-orange-500"
            >
              <h3 className="text-lg font-bold text-blue-400">{tool.title}</h3>
              <p className="mt-1 text-ink-400">{tool.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
