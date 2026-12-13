'use server'
import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
const val=(f:FormData,k:string)=>String(f.get(k)??'').trim()

// Require administrator access before creating or updating article content.
export async function saveArticle(f:FormData){
 const {supabase,user}=await requireAdmin()
 const id=val(f,'id'), title=val(f,'title'), slug=val(f,'slug'), status=val(f,'status')
 if(!title||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!['draft','published'].includes(status)) throw new Error('Invalid article')
 const row={title,slug,status,summary:val(f,'summary'),body_markdown:val(f,'body_markdown'),category_id:val(f,'category_id')||null,format:val(f,'format')||null,cover_image_url:val(f,'cover_image_url')||null,seo_title:val(f,'seo_title'),seo_description:val(f,'seo_description'),updated_at:new Date().toISOString(),published_at:status==='published'?new Date().toISOString():null}
 const result=id?await supabase.from('articles').update(row).eq('id',id):await supabase.from('articles').insert({...row,author_id:user.id})
 if(result.error) throw new Error(result.error.message)
 revalidatePath('/');revalidatePath('/articles');revalidatePath('/admin');redirect('/admin/articles')
}

// Maintain article taxonomy through the protected admin workflow.
export async function saveCategory(f:FormData){
 const {supabase}=await requireAdmin()
 const kind=val(f,'kind'),name=val(f,'name'),slug=val(f,'slug'),id=val(f,'id')
 if(!name||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!['article','quiz','tag'].includes(kind)) throw new Error('Invalid category')
 const table=kind==='article'?'article_categories':kind==='quiz'?'quiz_categories':'tags'
 const row={name,slug,...(kind==='tag'?{}:{is_active:f.get('active')==='on'}),...(kind==='quiz'?{type:val(f,'type')}: {})}
 const result=id?await supabase.from(table).update(row).eq('id',id):await supabase.from(table).insert(row)
 if(result.error)throw new Error(result.error.message)
 revalidatePath('/admin/categories')
}

// Change profile availability; this does not revoke existing authentication sessions.
export async function setAccount(f:FormData){
 const {supabase,user}=await requireAdmin()
 const id=val(f,'id')
 if(id===user.id)throw new Error('Cannot deactivate your own account')
 const {error}=await supabase.from('profiles').update({is_active:val(f,'active')==='true'}).eq('id',id).eq('role','user')
 if(error)throw new Error(error.message)
 revalidatePath('/admin/users')
}
