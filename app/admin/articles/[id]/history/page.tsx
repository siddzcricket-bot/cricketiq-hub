import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { notFound } from 'next/navigation'
async function Content({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!/^\d+$/.test(id))notFound()
  const {supabase}=await requireAdmin()
  const {data,error}=await supabase.from('article_revision_history').select('id,created_at,snapshot').eq('article_id',id).order('id',{ascending:false}).limit(100)
  return <div className="mx-auto max-w-4xl space-y-4 p-6"><Link href={'/admin/articles/'+id+'/edit'} className="text-blue-400">Back to editor</Link><h1 className="text-2xl font-bold">Revision History</h1><p className="text-sm text-ink-400">Load a previous version into the editor, review the changes and save when ready. The live article is not changed until you save.</p>{error?<p role="alert">Revision history is unavailable. Apply the editorial database migration.</p>:data?.length?data.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-navy-700 p-4"><div><strong>{r.snapshot.title}</strong><p className="text-xs text-ink-400">{new Date(r.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} · {r.snapshot.status}</p></div><Link className="text-blue-400" href={'/admin/articles/'+id+'/edit?revision='+r.id}>Load revision</Link></div>):<p>No revisions have been saved yet.</p>}</div>
}
export default function Page({params}:{params:Promise<{id:string}>}) {return <Suspense fallback={<p>Loading history…</p>}><Content params={params}/></Suspense>}
