import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import ArticleBody from '@/components/articles/article-body'
import { notFound } from 'next/navigation'
async function Content({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!/^\d+$/.test(id))notFound()
  const {supabase}=await requireAdmin()
  const {data}=await supabase.from('articles').select('title,summary,body_markdown').eq('id',id).maybeSingle()
  if(!data)notFound()
  return <article className="mx-auto max-w-3xl space-y-5 p-6"><Link className="text-blue-400" href={'/admin/articles/'+id+'/edit'}>Back to editor</Link><p className="text-xs font-semibold text-orange-500">Private editorial preview · saved version</p><h1 className="text-3xl font-bold">{data.title}</h1><p className="text-ink-400">{data.summary}</p><ArticleBody markdown={data.body_markdown}/></article>
}
export default function Page({params}:{params:Promise<{id:string}>}){return <Suspense fallback={<p>Loading preview…</p>}><Content params={params}/></Suspense>}
