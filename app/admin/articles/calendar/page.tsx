import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
async function Content(){
  const {supabase}=await requireAdmin()
  const {data,error}=await supabase.from('articles').select('id,title,scheduled_at').eq('status','draft').not('scheduled_at','is',null).order('scheduled_at').limit(100)
  return <section className="mx-auto max-w-4xl space-y-4 p-6"><Link href="/admin/articles" className="text-blue-400">All articles</Link><h1 className="text-2xl font-bold">Editorial Calendar</h1><p className="text-ink-400 text-sm">Upcoming scheduled publications · India time</p>{error?<p role="alert">Apply the editorial scheduling migration.</p>:data?.length?data.map(r=><div key={r.id} className="flex justify-between gap-3 rounded-lg border border-navy-700 p-4"><div><strong>{r.title}</strong><p className="text-sm text-ink-400">{new Date(r.scheduled_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</p></div><Link href={'/admin/articles/'+r.id+'/edit'} className="text-blue-400">Edit schedule</Link></div>):<p>No articles scheduled.</p>}</section>
}
export default function Page(){return <Suspense fallback={<p>Loading calendar…</p>}><Content/></Suspense>}
