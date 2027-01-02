import type { HistoryEvent } from '@/features/history/data'
export default function EventCard({ event }: { event: HistoryEvent }) {
  return (
    <article className="history-event overflow-hidden rounded-xl border border-navy-700 bg-navy-900">
      <div className="flex flex-col gap-3 p-5">
        {/* Optional editorially supplied photo; never use unverified placeholder imagery. */}
        {event.image_url && (
          // External editorial image URLs are not restricted to a fixed image host.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.image_url}
            alt=""
            className="h-40 w-full rounded-lg object-cover"
            loading="lazy"
          />
        )}
        <p className="text-sm font-bold text-orange-400">
          {new Date(event.event_date + 'T12:00:00Z').toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Asia/Kolkata',
          })}{' '}
          · {event.category}
        </p>
        <h3 className="text-lg font-bold">{event.title}</h3>
        {event.description && <p className="text-sm text-ink-400">{event.description}</p>}
        {event.source_url && (
          <a
            href={event.source_url}
            target="_blank"
            rel="noreferrer"
            className="w-fit text-xs text-blue-400"
          >
            Source ↗
          </a>
        )}
      </div>
    </article>
  )
}
