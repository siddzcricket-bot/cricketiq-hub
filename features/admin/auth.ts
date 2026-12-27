import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

// Central server-side authorization guard for admin pages and mutations.
export async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')
  const { data: allowed, error: roleError } = await supabase.rpc('is_admin')
  if (roleError || allowed !== true) redirect('/')
  return { supabase, user }
}
