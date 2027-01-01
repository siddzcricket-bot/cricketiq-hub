import { Suspense } from 'react'
import { signedIn } from '@/features/contributor/data'
import { ARTICLE_COLUMNS, toArticle, type ArticleRow } from '@/features/articles/queries'
import ArticleCard from '@/components/articles/article-card'
import Link from 'next/link'
async function Content() {
  const { supabase: s, user } = await signedIn('/bookmarks')
  const { data, error } = await s
    .from('article_bookmarks')
    .select('article_id')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw Error(error.message)
  const ids = (data ?? []).map((x) => x.article_id)
  const { data: articles } = ids.length
    ? await s.from('article_public_catalog').select(ARTICLE_COLUMNS).in('id', ids)
    : { data: [] }
  return (
    <div className="space-y-4">
      {!articles?.length && <p className="text-ink-400">No saved published articles yet.</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {((articles ?? []) as ArticleRow[]).map((x) => (
          <ArticleCard key={x.id} article={toArticle(x)} />
        ))}
      </div>
      <Link href="/articles" className="text-blue-400">
        Explore articles →
      </Link>
    </div>
  )
}
export default function Page() {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <h1 className="text-3xl font-black">My Bookmarks</h1>
      <Suspense fallback="Loading bookmarks…">
        <Content />
      </Suspense>
    </main>
  )
}
