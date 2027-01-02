import Link from 'next/link'
import { calculatorPages, pageMetadata } from '@/features/seo/catalog'
import CricketCalculators from './calculators'

export const metadata = pageMetadata('/calculators')

export default function CalculatorsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <header className="utility-hero space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-orange-500">Tools</p>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Cricket Calculators</h1>
        <p className="max-w-3xl text-ink-400">
          Pick a tool to open it below. Enter overs in cricket notation: 12.3 means 12 overs and 3
          balls.
        </p>
      </header>

      <CricketCalculators />
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Calculator Guides and Examples</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {calculatorPages.map((tool) => (
            <Link
              key={tool.id}
              href={'/calculators/' + tool.id}
              className="rounded-xl border border-navy-700 p-4 text-blue-400 hover:border-blue-500"
            >
              {tool.title}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
