import DlsCalculator from '@/components/dls/dls-calculator'
export const metadata = {
  title: 'DLS Calculator',
  description: 'Educational cricket rain interruption and revised target estimates.',
}
export default function DlsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <header>
        <h1 className="text-3xl font-extrabold">DLS Calculator</h1>
        <p className="mt-2 text-ink-400">
          Estimate revised targets and par scores for rain-affected cricket matches.
        </p>
      </header>
      <p className="rounded-xl border border-navy-700 bg-navy-900 p-4 text-sm text-ink-400">
        <strong className="text-orange-400">
          Educational estimate — not an official DLS calculation.
        </strong>{' '}
        Uses the ICC-published Duckworth–Lewis 2002 Standard Edition resource table, with ball-level
        linear interpolation. Current professional DLS uses updated methodology, so official results
        may differ.
      </p>
      <DlsCalculator />
      <p className="text-sm text-ink-400">
        Official reference for comparison:{' '}
        <a
          className="text-blue-400 cricket-inline-action"
          href="https://www.icc-cricket.com/about/cricket/rules-and-regulations/duckworth-lewis-stern"
        >
          ICC Duckworth–Lewis–Stern resources
        </a>
        . Enter every interruption that reduces the scheduled quota, including early termination of
        the first innings.
      </p>
    </div>
  )
}
