import { SITE_URL } from '@/lib/site'

const linkClass =
  'rounded-md border border-navy-700 px-3 py-1.5 text-sm text-ink-400 transition hover:bg-navy-800 hover:text-white'

export default function ShareLinks({ title, slug }: { title: string; slug: string }) {
  const url = encodeURIComponent(`${SITE_URL}/articles/${slug}`)
  const text = encodeURIComponent(title)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink-400">Share:</span>
      <a
        href={`https://wa.me/?text=${text}%20${url}`}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        WhatsApp
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${text}&url=${url}`}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        X
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${url}`}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Facebook
      </a>
    </div>
  )
}