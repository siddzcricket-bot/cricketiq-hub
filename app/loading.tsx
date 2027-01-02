export default function Loading() {
  return <div role="status" className="mx-auto max-w-6xl space-y-5 p-5">
    <div className="flex items-center gap-3 text-sm text-ink-400"><span className="cricket-brand-ball loading-cricket-ball h-8 w-8 rounded-full" aria-hidden="true"/> Loading CricketIQ…</div>
    <div aria-hidden="true" className="space-y-4 animate-pulse"><div className="h-28 rounded-2xl border border-navy-700 bg-navy-900"/><div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map(i => <div key={i} className="h-32 rounded-2xl border border-navy-700 bg-navy-900"/>)}</div></div>
  </div>
}
