import type { Metadata } from 'next'
import CricketCalculators from './calculators'

export const metadata: Metadata = {
  title: 'Cricket Calculators',
  description:
    'DLS calculator, tournament manager, run rate, required rate, net run rate, batting and bowling averages, strike rate and economy.',
}

export default function CalculatorsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <header className="space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-orange-500">Tools</p>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Cricket Calculators</h1>
        <p className="max-w-3xl text-ink-400">
          Pick a tool to open it below. Enter overs in cricket notation: 12.3 means 12 overs and 3
          balls.
        </p>
      </header>

      <CricketCalculators />
    </div>
  )
}
