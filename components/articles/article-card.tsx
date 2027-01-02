import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import type { Article } from '@/types/article'
import { formatDate } from '@/lib/format-date'
import ArticlePreviewLink from '@/components/articles/article-preview-link'

export default function ArticleCard({ article }: { article: Article }) {
  const date = formatDate(article.publishedAt)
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
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase leading-relaxed tracking-wide text-blue-400">
          {article.category}
        </p>
        <h3 className="mt-3 text-lg font-bold leading-7 group-hover:text-orange-400">
          <ArticlePreviewLink
            href={`/articles/${article.slug}`}
            title={article.title}
            category={article.category}
            summary={article.summary}
            author={article.author}
            date={date}
            readMinutes={article.readMinutes}
          />
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-ink-400">{article.summary}</p>
        <p className="mt-auto pt-5 text-xs leading-5 text-ink-400">
          {article.authorId ? (
            <Link href={'/authors/' + article.authorId}>{article.author}</Link>
          ) : (
            article.author
          )}{' '}
          · {date} · {article.readMinutes} min read
        </p>
      </div>
    </article>
  )
}
