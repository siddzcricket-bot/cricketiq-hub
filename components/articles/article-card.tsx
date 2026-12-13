import Link from 'next/link'
import type { Article } from '@/types/article'
import { formatDate } from '@/lib/format-date'

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="group flex flex-col rounded-xl border border-navy-700 bg-navy-900 p-5 transition hover:-translate-y-0.5 hover:border-blue-500/60">
      <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">
        {article.category}
      </p>
      <h3 className="mt-2 text-lg font-bold leading-snug group-hover:text-orange-400">
        <Link href={`/articles/${article.slug}`}>{article.title}</Link>
      </h3>
      <p className="mt-2 line-clamp-3 text-sm text-ink-400">{article.summary}</p>
      <p className="mt-auto pt-4 text-xs text-ink-400">
        {article.author} · {formatDate(article.publishedAt)} · {article.readMinutes} min read
      </p>
    </article>
  )
}