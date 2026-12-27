import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireContributor, type Submission } from '@/features/contributor/data'
import Editor from '@/components/contributor/editor'
async function Content({ params }: { params: Promise<{ id?: string }> }) {
  const { supabase: s, user } = await requireContributor()
  const id = (await params).id
  const [a, b, c, admin] = await Promise.all([
    id
      ? s
          .from('article_submissions')
          .select('*')
          .eq('id', id)
          .eq('author_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    s.from('article_categories').select('id,name').eq('is_active', true).order('name'),
    s.from('tags').select('id,name').order('name'),
    s.rpc('is_admin'),
  ])
  if (id && (!a.data || a.error)) notFound()
  return (
    <Editor
      submission={a.data as Submission | null}
      categories={b.data ?? []}
      tags={c.data ?? []}
      userId={user.id}
      isAdmin={admin.data === true}
    />
  )
}
export default function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-5">
      <Link href="/contributor">← Contributor Studio</Link>
      <Suspense fallback="Loading editor…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
