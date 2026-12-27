import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'
import ArticleForm from '@/components/admin/article-form'

export const metadata = { title: 'Edit article | Admin', robots: { index: false, follow: false } }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) notFound()

  const { supabase } = await requireAdmin()
  const [article, categories, tags, links] = await Promise.all([
    supabase
      .from('articles')
      .select(
        'id, title, slug, summary, body_markdown, cover_image_url, seo_title, seo_description, category_id, format, status',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('article_categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('article_tags').select('tag_id').eq('article_id', id),
  ])

  if (article.error || categories.error || tags.error || links.error)
    throw new Error('Unable to load the article')
  if (!article.data) notFound()

  return (
    <ArticleForm
      article={article.data}
      categories={categories.data ?? []}
      tags={tags.data ?? []}
      selectedTagIds={(links.data ?? []).map((row: { tag_id: number }) => row.tag_id)}
    />
  )
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/articles" className="text-sm text-blue-400 hover:text-blue-300">
        ← All articles
      </Link>
      <h1 className="text-2xl font-extrabold">Edit article</h1>
      <Suspense fallback={<p className="text-ink-400">Loading article editor…</p>}>
        <Content params={params} />
      </Suspense>
    </div>
  )
}
