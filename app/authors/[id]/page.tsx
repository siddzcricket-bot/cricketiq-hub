import { Suspense, cache } from 'react'
import { pageMetadata } from '@/features/seo/catalog'
import { JsonLd, BreadcrumbSchema } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createPublicClient } from '@/lib/supabase/public'
import { ARTICLE_COLUMNS, toArticle, type ArticleRow } from '@/features/articles/queries'
import ArticleCard from '@/components/articles/article-card'
const author = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await createPublicClient()
    .from('author_profiles')
    .select('name,bio,photo_url')
    .eq('user_id', id)
    .maybeSingle()
  if (error) throw Error(error.message)
  return data
})
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const profile = await author(id)
  return profile
    ? pageMetadata(
        '/authors/' + id,
        profile.name + ' – CricketIQ author',
        profile.bio || 'CricketIQ contributor profile.',
      )
    : { title: 'Author not found', robots: { index: false } }
}
async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const s = createPublicClient(),
    [p, a] = await Promise.all([
      author(id),
      s
        .from('article_public_catalog')
        .select(ARTICLE_COLUMNS, { count: 'exact' })
        .eq('public_author_id', id)
        .order('published_at', { ascending: false })
        .limit(24),
    ])
  if (!p) notFound()
  return (
    <div className="space-y-5">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            name: p.name,
            description: p.bio,
            image: p.photo_url || undefined,
            url: SITE_URL + '/authors/' + id,
          },
        }}
      />
      <BreadcrumbSchema
        items={[
          { name: 'Articles', path: '/articles' },
          { name: p.name, path: '/authors/' + id },
        ]}
      />
      <header className="cricket-hero rounded-2xl p-6">
        <div className="flex items-center gap-4">
          {p.photo_url && (
            // External editorial image URLs are not restricted to a fixed image host.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.photo_url} alt="" className="h-20 w-20 rounded-full object-cover" />
          )}
          <div>
            <h1 className="text-3xl font-black">{p.name}</h1>
            <p className="text-ink-400">{p.bio}</p>
            <p className="mt-2 text-sm text-blue-400">{a.count ?? 0} published articles</p>
          </div>
        </div>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {((a.data ?? []) as ArticleRow[]).map((x) => (
          <ArticleCard key={x.id} article={toArticle(x)} />
        ))}
      </div>
      <Link className="text-blue-400" href={'/articles?author=' + id}>
        Browse all articles by this author →
      </Link>
    </div>
  )
}
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-6xl p-5">
      <Suspense fallback="Loading author…">
        <Content params={params} />
      </Suspense>
    </main>
  )
}
