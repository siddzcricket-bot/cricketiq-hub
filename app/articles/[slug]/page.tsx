import { Suspense } from 'react'
import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/site'
import ArticleView from '@/components/articles/article-view'
import { getArticleBySlug } from '@/features/articles/detail-queries'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = await getArticleBySlug(slug)

  if (!article) return { title: 'Article not found', robots: { index: false } }

  const title = article.seoTitle || article.title
  const description = article.seoDescription || article.summary

  return {
    title,
    description,
    alternates: { canonical: SITE_URL + '/articles/' + article.slug },
    twitter: {
      card: article.coverImage ? 'summary_large_image' : 'summary',
      title,
      description,
      images: article.coverImage ? [article.coverImage] : undefined,
    },
    openGraph: {
      title,
      description,
      type: 'article',
      url: SITE_URL + '/articles/' + article.slug,
      authors: [article.author],
      images: article.coverImage ? [article.coverImage] : undefined,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      siteName: 'CricketIQ',
    },
  }
}

export default function ArticlePage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div aria-hidden="true" className="mx-auto max-w-3xl space-y-4 px-4 py-10">
          <div className="h-8 w-3/4 animate-pulse rounded bg-navy-900" />
          <div className="h-4 w-full animate-pulse rounded bg-navy-900" />
          <div className="h-64 animate-pulse rounded bg-navy-900" />
        </div>
      }
    >
      <ArticleView params={params} />
    </Suspense>
  )
}
