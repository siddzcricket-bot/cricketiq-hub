import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getActiveCategories, getArticleArchive } from '@/features/articles/queries'
import { parseArchiveParams, PAGE_SIZE } from '@/features/articles/filters'
import { pageMetadata } from '@/features/seo/catalog'
import { BreadcrumbSchema } from '@/components/seo/json-ld'
import ArticleCard from '@/components/articles/article-card'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }
export async function generateMetadata({ params, searchParams }: Props) {
  const { slug } = await params
  const page = parseArchiveParams(await searchParams).page
  const category = (await getActiveCategories()).find((item) => item.slug === slug)
  if (!category) return { title: 'Category not found', robots: { index: false } }
  return pageMetadata(
    '/articles/category/' + slug + (page > 1 ? '?page=' + page : ''),
    category.name + ' articles',
    'Read the latest CricketIQ articles about ' + category.name + '.',
  )
}
async function Content({ params, searchParams }: Props) {
  const { slug } = await params
  const filters = parseArchiveParams({ ...(await searchParams), category: slug })
  const category = (await getActiveCategories()).find((item) => item.slug === slug)
  if (!category) notFound()
  const { articles, total } = await getArticleArchive(filters)
  if (filters.page > Math.max(1, Math.ceil(total / PAGE_SIZE))) notFound()
  const path = '/articles/category/' + slug
  return (
    <div className="space-y-6">
      <Link href="/articles" className="text-blue-400">
        All articles
      </Link>
      <h1 className="text-3xl font-extrabold">{category.name}</h1>
      <p className="text-ink-400">{total} published articles</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>
      {!articles.length && <p>No articles published in this category yet.</p>}
      <nav className="flex gap-4 text-blue-400">
        {filters.page > 1 && (
          <Link href={path + (filters.page > 2 ? '?page=' + (filters.page - 1) : '')}>
            Previous page
          </Link>
        )}
        {filters.page * PAGE_SIZE < total && (
          <Link href={path + '?page=' + (filters.page + 1)}>Next page</Link>
        )}
      </nav>
      <BreadcrumbSchema
        items={[
          { name: 'Articles', path: '/articles' },
          { name: category.name, path },
        ]}
      />
    </div>
  )
}
export default function Page(props: Props) {
  return (
    <div className="mx-auto max-w-6xl p-5">
      <Suspense fallback={<p>Loading articles…</p>}>
        <Content {...props} />
      </Suspense>
    </div>
  )
}
