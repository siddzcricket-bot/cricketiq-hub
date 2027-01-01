import { readSettings, withSettings } from '@/features/articles/editorial-blocks'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'
import ArticleForm from '@/components/admin/article-form'

export const metadata = { title: 'Edit article | Admin', robots: { index: false, follow: false } }

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string }> }) {
  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) notFound()

  const { supabase } = await requireAdmin()
  const [article, categories, tags, links] = await Promise.all([
    supabase
      .from('articles')
      .select(
        'id, title, slug, summary, body_markdown, cover_image_url, seo_title, seo_description, category_id, format, status, scheduled_at, is_featured, is_breaking',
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

  const revision = (await searchParams).revision
  let savedTags = (links.data ?? []).map((row: { tag_id: number }) => row.tag_id)
  if (revision && /^\d+$/.test(revision)) {
    const { data } = await supabase.from('article_revision_history').select('snapshot').eq('article_id',id).eq('id',revision).maybeSingle()
    if (!data) notFound()
    const old = data.snapshot
    // Restore content into the editor, not directly to the live article.
    for (const key of ['title','summary','body_markdown','cover_image_url','seo_title','seo_description','category_id','format'] as const) article.data[key] = old[key]
    if (Array.isArray(old.tag_ids)) savedTags = old.tag_ids
  }
  article.data.body_markdown = withSettings(article.data.body_markdown, {...readSettings(article.data.body_markdown), featured:article.data.is_featured, breaking:article.data.is_breaking})
  return (
    <ArticleForm
      article={article.data}
      categories={categories.data ?? []}
      tags={tags.data ?? []}
      selectedTagIds={savedTags}
    />
  )
}

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string }> }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/articles" className="text-sm text-blue-400 hover:text-blue-300">
        ← All articles
      </Link>
      <h1 className="text-2xl font-extrabold">Edit Article</h1>
      <Suspense fallback={<p className="text-ink-400">Loading article editor…</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
