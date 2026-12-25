'use server'
import {requireAdmin} from '@/features/admin/auth'
import {revalidatePath} from 'next/cache'
import {csvCells} from '@/features/rooms/auction'
const val=(f:FormData,k:string)=>String(f.get(k)??'').trim()
function clean(input:Record<string,string>){
 const event_date=input.event_date??'',title=input.title?.trim()??'',description=input.description??'',category=input.category||'History'
 if(!/^\d{4}-\d{2}-\d{2}$/.test(event_date)||Number.isNaN(Date.parse(event_date))||new Date(event_date).toISOString().slice(0,10)!==event_date||!title||title.length>250||description.length>10000||category.length>80)throw Error('Invalid date, title, category or description')
 const link=(s:string|undefined)=>{if(!s)return null;if(!/^https?:\/\//i.test(s)||s.length>1000)throw Error('Use a valid HTTP(S) URL');return s}
 return {event_date,title,description,category,image_url:link(input.image_url),source_url:link(input.source_url),is_published:['true','yes','1','on','published'].includes(input.is_published?.toLowerCase()),updated_at:new Date().toISOString()}
}
function refresh(){revalidatePath('/');revalidatePath('/history');revalidatePath('/admin/history')}
export async function saveHistory(f:FormData){const {supabase:s}=await requireAdmin();const id=val(f,'id'),row=clean(Object.fromEntries([...f.entries()].map(([k,v])=>[k,String(v)])));const {error}=id?await s.from('cricket_history_events').update(row).eq('id',id):await s.from('cricket_history_events').insert(row);if(error)throw Error(error.message);refresh()}
export async function manageHistory(f:FormData){const {supabase:s}=await requireAdmin();const ids=f.getAll('id').map(String).filter(v=>/^\d{1,12}$/.test(v));if(!ids.length||ids.length>100)throw Error('Select 1–100 valid rows');const action=val(f,'action');if(!['publish','unpublish','delete'].includes(action))throw Error('Invalid action');const {error}=action==='delete'?await s.from('cricket_history_events').delete().in('id',ids):await s.from('cricket_history_events').update({is_published:action==='publish',updated_at:new Date().toISOString()}).in('id',ids);if(error)throw Error(error.message);refresh()}
export async function importHistory(text:string){
 const {supabase:s}=await requireAdmin();if(text.length>1_000_000)throw Error('Use a CSV under 1 MB');const cells=csvCells(text.replace(/^\uFEFF/,'')),headers=cells.shift()?.map(x=>x.toLowerCase())??[];if(!headers.includes('event_date')||!headers.includes('title')||cells.length>500)throw Error('Use event_date and title headers, maximum 500 rows');const issues:string[]=[],rows:ReturnType<typeof clean>[]=[],keys=new Set<string>();cells.forEach((row,i)=>{try{const v=clean({...Object.fromEntries(headers.map((h,j)=>[h,row[j]??''])),is_published:'false'});const key=v.event_date+'|'+v.title.toLowerCase();if(keys.has(key))throw Error('Duplicate row');keys.add(key);rows.push(v)}catch(e){issues.push('Row '+(i+2)+': '+String(e))}})
 let inserted=0;for(let i=0;i<rows.length;i+=50){const {data,error}=await s.from('cricket_history_events').upsert(rows.slice(i,i+50),{onConflict:'event_date,title',ignoreDuplicates:true}).select('id');if(error)throw Error(error.message);inserted+=data?.length??0}refresh();return {inserted,duplicates:rows.length-inserted,issues}
}
