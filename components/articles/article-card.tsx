import Link from 'next/link'
import { ArrowUpRight, Clock3 } from 'lucide-react'
import type { Article } from '@/types/article'
import { formatDate } from '@/lib/format-date'

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article
      className="premium-article-card group flex flex-col overflow-hidden rounded-2xl editorial-story-card"
      data-cover={article.coverImage ? 'present' : 'absent'}
    >
      {article.coverImage ? (
        // External editorial image URLs are not restricted to a fixed image host.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={article.coverImage}
          alt=""
          loading="lazy"
          className="aspect-[16/9] max-h-36 w-full object-cover"
        />
      ) : null}
      <div className="editorial-card-copy flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase leading-relaxed tracking-wide text-blue-400">
          {article.category}
        </p>
        <h3 className="editorial-card-title mt-3 text-lg font-bold leading-7">
          <Link href={`/articles/${article.slug}`}>
            {article.title}{' '}
            <ArrowUpRight size={15} className="inline text-orange-400" aria-hidden="true" />
          </Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-ink-400">{article.summary}</p>
        <p className="mt-auto pt-5 text-xs leading-5 text-ink-400">
          {article.authorId ? (
            <Link href={'/authors/' + article.authorId}>{article.author}</Link>
          ) : (
            article.author
          )}{' '}
          · {formatDate(article.publishedAt)}
          <span className="editorial-read-time"><Clock3 size={12} aria-hidden="true"/> {article.readMinutes} min read</span>
        </p>
      </div>
    </article>
  )
}
