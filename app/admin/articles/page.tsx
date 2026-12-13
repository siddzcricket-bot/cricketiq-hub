// Protected article management and editing view.
import { Suspense } from 'react'
import { requireAdmin } from '@/features/admin/auth'
import { saveArticle } from '@/features/admin/actions'
const field='w-full rounded border border-navy-700 bg-navy-800 p-2'
async function Content({params}:{params:Promise<{id?:string}>}){
 const {supabase}=await requireAdmin()
 const {id}=await params
 const [list,cats,selected]=await Promise.all([supabase.from('articles').select('id,title,status').order('id',{ascending:false}).limit(100),supabase.from('article_categories').select('id,name'),id?supabase.from('articles').select('*').eq('id',id).single():Promise.resolve({data:null,error:null})])
 if(list.error||cats.error||selected.error)throw new Error('Unable to load articles')
 const a=selected.data
 return <div className="grid gap-6 lg:grid-cols-2"><section><h1 className="text-2xl font-bold">Articles</h1><a href="/admin/articles" className="text-blue-400">+ New article</a>{list.data?.map(x=><a key={x.id} href={'?id='+x.id} className="block border-b border-navy-700 p-3">{x.title} · {x.status}</a>)}</section><form action={saveArticle} className="space-y-3"><h2 className="text-xl font-bold">{a?'Edit':'Create'} article</h2><input type="hidden" name="id" value={a?.id??''}/>{['title','slug','summary','cover_image_url','seo_title','seo_description'].map(k=><label key={k} className="block">{k.replaceAll('_',' ')}<input name={k} className={field} defaultValue={a?.[k]??''} required={k==='title'||k==='slug'}/></label>)}<label>Markdown<textarea name="body_markdown" rows={12} className={field} defaultValue={a?.body_markdown??''}/></label><label>Category<select name="category_id" className={field} defaultValue={a?.category_id??''}><option value="">None</option>{cats.data?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Format<select name="format" className={field} defaultValue={a?.format??''}>{['','test','odi','t20i','t20_league','general'].map(x=><option key={x}>{x}</option>)}</select></label><label>Status<select name="status" className={field} defaultValue={a?.status??'draft'}><option>draft</option><option>published</option></select></label><button className="rounded bg-blue-500 px-4 py-2 text-white">Save article</button></form></div>
}
export default function Page({searchParams}:{searchParams:Promise<{id?:string}>}){return <div className="mx-auto max-w-6xl p-5"><a href="/admin">← Dashboard</a><Suspense fallback="Loading…"><Content params={searchParams}/></Suspense></div>}
