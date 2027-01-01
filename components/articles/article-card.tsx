import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { Article } from '@/types/article'
import { formatDate } from '@/lib/format-date'

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article
      className="premium-article-card group flex flex-col overflow-hidden rounded-2xl"
      data-cover={article.coverImage ? 'present' : 'absent'}
    >
      {article.coverImage ? (
        // External editorial image URLs are not restricted to a fixed image host.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={article.coverImage}
          alt=""
          loading="lazy"
          className="aspect-[3/1] max-h-36 w-full object-cover transition duration-300 motion-safe:group-hover:scale-[1.025] motion-reduce:transition-none"
        />
      ) : null}
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">
          {article.category}
        </p>
        <h3 className="mt-2 text-base font-bold leading-snug group-hover:text-orange-400">
          <Link href={`/articles/${article.slug}`}>
            {article.title}{' '}
            <ArrowUpRight size={15} className="inline text-orange-400" aria-hidden="true" />
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm text-ink-400">{article.summary}</p>
        <p className="mt-auto pt-3 text-xs text-ink-400">
          {article.authorId ? (
            <Link href={'/authors/' + article.authorId}>{article.author}</Link>
          ) : (
            article.author
          )}{' '}
          · {formatDate(article.publishedAt)} · {article.readMinutes} min read
        </p>
      </div>
    </article>
  )
}
