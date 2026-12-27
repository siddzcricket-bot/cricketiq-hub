import { SITE_URL } from '@/lib/site'

export default function SeoPreview({
  title,
  description,
  slug,
}: {
  title: string
  description: string
  slug: string
}) {
  return (
    <section className="space-y-2 rounded-xl border border-navy-700 bg-navy-950 p-3">
      <h3 className="font-semibold text-sm">Search result preview</h3>
      <p className="break-all text-xs text-ink-400">
        {SITE_URL}/articles/{slug || 'article-slug'}
      </p>
      <p className="break-words text-lg text-blue-400">{title || 'Article title'} | CricketIQ</p>
      <p className="break-words text-sm text-ink-400">
        {description || 'Add a useful summary or SEO description.'}
      </p>
      <p className="text-xs">
        Title: {title.length} characters · Description: {description.length} characters
      </p>
      <p className="text-xs text-ink-400">
        Aim for clear, distinctive titles and descriptions. Google may display a different snippet.
      </p>
    </section>
  )
}
