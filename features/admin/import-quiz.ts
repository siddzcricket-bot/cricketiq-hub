'use server'
import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'

// Validate a batch and delegate atomic question creation to the database RPC.
export async function importQuiz(rows: Record<string,string>[], publish:boolean){
 const {supabase}=await requireAdmin()
 if(!Array.isArray(rows)||rows.length>100)throw new Error('Maximum 100 rows per batch')
 const results:{ok:boolean;message:string}[]=[]
 for(const r of rows){
 const correct=['A','B','C','D'].indexOf(String(r.correct).trim().toUpperCase())+1
 const options=[r.option_a,r.option_b,r.option_c,r.option_d]
 if(!r.question?.trim()||!r.explanation?.trim()||!correct||options.some(o=>!o?.trim())||new Set(options.map(o=>o.trim().toLowerCase())).size!==4){results.push({ok:false,message:'Missing fields, invalid answer or duplicate options'});continue}
 const {error}=await supabase.rpc('admin_create_quiz',{p:{question:r.question,options,correct,explanation:r.explanation,era:r.era||'',format:r.format||'',difficulty:r.difficulty||'beginner',category_id:r.category_id||'',published:publish===true}})
 results.push({ok:!error,message:error?.message??'Imported'})
 }
 revalidatePath('/admin/quiz')
 revalidatePath('/admin')
 revalidatePath('/quiz')
 revalidatePath('/quiz/play')
 return results
}

