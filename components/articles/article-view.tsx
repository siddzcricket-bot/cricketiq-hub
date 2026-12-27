import { readSettings } from '@/features/articles/editorial-blocks'
import { articleBlocks } from '@/features/articles/social-embeds'
import Link from 'next/link'
import { JsonLd, BreadcrumbSchema } from '@/components/seo/json-ld'
import { notFound } from 'next/navigation'
import AdSlot from '@/components/ads/ad-slot'
import ArticleBody from '@/components/articles/article-body'
import ArticleCard from '@/components/articles/article-card'
import ArticleEngagement from '@/components/articles/article-engagement'
import ShareLinks from '@/components/articles/share-links'
import { getArticleBySlug, getRelatedArticles } from '@/features/articles/detail-queries'
import { formatDate } from '@/lib/format-date'
import { SITE_URL } from '@/lib/site'

export default async function ArticleView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = await getArticleBySlug(slug)

  if (!article) notFound()

  const settings = readSettings(article.body)
  const related = await getRelatedArticles(article.categoryId, article.id, settings.related ?? [])
  const faqs = articleBlocks(article.body).flatMap(b => 'content' in b && b.content.type === 'faq' ? [{'@type': 'Question', name:b.content.question, acceptedAnswer:{'@type':'Answer',text:b.content.answer}}] : [])

  // Structured data so search engines understand the page.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.summary,
    datePublished: article.publishedAt,
    author: article.authorId
      ? { '@type': 'Person', name: article.author, url: SITE_URL + '/authors/' + article.authorId }
      : { '@type': 'Organization', name: article.author },
    publisher: { '@type': 'Organization', name: 'CricketIQ', url: SITE_URL },
    dateModified: article.updatedAt,
    image: article.coverImage || undefined,
    mainEntityOfPage: `${SITE_URL}/articles/${article.slug}`,
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/articles" className="text-sm text-blue-400 hover:text-blue-300">
        ← All articles
      </Link>

      <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-blue-400">
        {article.categorySlug ? (
          <Link href={'/articles/category/' + article.categorySlug}>{article.category}</Link>
        ) : (
          article.category
        )}
      </p>
      <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{article.title}</h1>
      <p className="mt-3 text-lg text-ink-400">{article.summary}</p>
      <p className="mt-4 text-sm text-ink-400">
        {article.authorId ? (
          <Link href={'/authors/' + article.authorId} className="text-blue-400">
            {article.author}
          </Link>
        ) : (
          article.author
        )}{' '}
        {settings.coauthors && <> · With {settings.coauthors}</>} · {formatDate(article.publishedAt)} · {article.readMinutes} min read
      </p>

      <ArticleEngagement id={article.id} initialViews={article.views ?? 0} />
      {article.coverImage && (
        // External editorial image URLs are not restricted to a fixed image host.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={article.coverImage}
          alt={settings.coverAlt || article.title}
          className="mt-6 max-h-96 w-full rounded-xl object-cover"
        />
      )}
      {settings.coverCredit && <p className="mt-2 text-xs text-ink-400">Image credit: {settings.coverCredit}</p>}
      <hr className="my-8 border-navy-700" />

      <ArticleBody markdown={article.body} promoteGames />

      <hr className="my-8 border-navy-700" />
      <ShareLinks title={article.title} slug={article.slug} />

      <AdSlot placement="article" className="mt-8" />

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-14">
          <h2 id="related-heading" className="mb-5 text-2xl font-bold">
            Related articles
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {related.map((item) => (
              <ArticleCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}

      <JsonLd data={jsonLd} />
      {faqs.length > 0 && <JsonLd data={{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs}}/>}
      <BreadcrumbSchema
        items={[
          { name: 'Articles', path: '/articles' },
          ...(article.categorySlug
            ? [{ name: article.category, path: '/articles/category/' + article.categorySlug }]
            : []),
          { name: article.title, path: '/articles/' + article.slug },
        ]}
      />
    </article>
  )
}
