import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import ArticleForm from '@/components/admin/article-form'

export const metadata = { title: 'New article | Admin', robots: { index: false, follow: false } }

async function Content() {
  const { supabase } = await requireAdmin()
  const [categories, tags] = await Promise.all([
    supabase.from('article_categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
  ])
  if (categories.error || tags.error) throw new Error('Unable to load form options')

  return (
    <ArticleForm categories={categories.data ?? []} tags={tags.data ?? []} selectedTagIds={[]} />
  )
}

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/articles" className="text-sm text-blue-400 hover:text-blue-300">
        ← All articles
      </Link>
      <h1 className="text-2xl font-extrabold">New article</h1>
      <Suspense fallback={<p className="text-ink-400">Loading article editor…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
