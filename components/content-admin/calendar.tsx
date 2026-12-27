import Link from 'next/link'
import { CalendarDays } from 'lucide-react'
import { dateCoverage, type CmsSummary } from '@/features/content-admin/model'
import { Metric, button, panel } from '@/components/auction/ui'

// Use a leap-year calendar so coverage includes historical events on February 29.
export default function CalendarCoverage({ summary }: { summary: CmsSummary }) {
  const days = dateCoverage(summary.calendar ?? {}),
    covered = days.filter((d) => d.count > 0).length
  return (
    <section className={panel + ' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <CalendarDays size={20} /> Annual event coverage
        </h2>
        <Link
          prefetch={false}
          download
          className={button}
          href="/admin/history/export?coverage=missing"
        >
          Export missing dates
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Metric label="Days covered" value={covered + '/366'} color="text-status-success" />
        <Metric label="Missing days" value={366 - covered} color="text-status-error" />
        <Metric label="Coverage" value={((covered / 366) * 100).toFixed(1) + '%'} />
      </div>
      <p className="text-xs text-ink-400">
        Published events only · leap-day included. Choose a calendar day to manage events for that
        date.
      </p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => {
          const m = String(i + 1).padStart(2, '0'),
            monthDays = days.filter((d) => d.day.startsWith(m + '-'))
          return (
            <div key={m} className="rounded-xl border border-navy-700 p-3">
              <p className="font-semibold text-sm mb-2">
                {new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
                  new Date(Date.UTC(2000, i, 1)),
                )}{' '}
                · {monthDays.filter((d) => d.count).length}/{monthDays.length}
              </p>
              <div className="grid grid-cols-7 gap-1">
                {monthDays.map((d) => (
                  <Link
                    key={d.day}
                    href={'/admin/history?month=' + (i + 1) + '&day=' + Number(d.day.slice(3))}
                    title={d.day + ' · ' + d.count + ' published events'}
                    aria-label={d.day + ': ' + d.count + ' published events'}
                    className={
                      'rounded text-center text-[11px] py-1 hover:ring-1 hover:ring-blue-500 ' +
                      (d.count === 0
                        ? 'bg-red-500/15 text-status-error'
                        : d.count === 1
                          ? 'bg-emerald-500/15 text-status-success'
                          : 'bg-emerald-500/40 text-ink-100')
                    }
                  >
                    {Number(d.day.slice(3))}
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {[0, 1].map((count) => (
        <details key={count} className="rounded-lg border border-navy-700 p-3">
          <summary className="cursor-pointer font-semibold">
            {count === 0 ? 'Missing dates' : 'Dates with only one published event'} (
            {days.filter((d) => d.count === count).length})
          </summary>
          <div className="mt-2 max-h-56 overflow-auto flex flex-wrap gap-2">
            {days
              .filter((d) => d.count === count)
              .map((d) => (
                <Link
                  key={d.day}
                  className={button}
                  href={
                    '/admin/history?month=' +
                    Number(d.day.slice(0, 2)) +
                    '&day=' +
                    Number(d.day.slice(3))
                  }
                >
                  {d.day}
                </Link>
              ))}
          </div>
        </details>
      ))}
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="text-status-error">Red: missing</span>
        <span className="text-status-success">Light green: one event</span>
        <span>Dark green: multiple events</span>
      </div>
    </section>
  )
}
