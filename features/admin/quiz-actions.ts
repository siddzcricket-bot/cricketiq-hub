'use server'
import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'

// Create a question and its answer options through the protected RPC.
export async function addQuestion(f:FormData){
 const {supabase}=await requireAdmin()
 const p={question:String(f.get('question')??''),options:[1,2,3,4].map(i=>String(f.get('option'+i)??'')),correct:Number(f.get('correct')),explanation:String(f.get('explanation')??''),category_id:String(f.get('category_id')??''),era:String(f.get('era')??''),format:String(f.get('format')??''),difficulty:String(f.get('difficulty')??'beginner'),published:f.get('published')==='on'}
 const {error}=await supabase.rpc('admin_create_quiz',{p});if(error)throw new Error(error.message);revalidatePath('/admin/quiz')
}

// Update publication visibility without deleting question history.
export async function toggleQuestion(f:FormData){const {supabase}=await requireAdmin();const {error}=await supabase.from('quiz_questions').update({is_published:f.get('published')==='true'}).eq('id',String(f.get('id')));if(error)throw new Error(error.message);revalidatePath('/admin/quiz')}
