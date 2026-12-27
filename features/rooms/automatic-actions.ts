'use server'
import { createClient } from '@/lib/supabase/server'
export async function createAutomaticGame(
  team: string,
  mode: string,
  difficulty: string,
  duration: number,
) {
  const s = await createClient(),
    { data, error } = await s.rpc('auto_ipl_create', {
      p_team: team,
      p_mode: mode,
      p_difficulty: difficulty,
      p_duration: duration,
    })
  if (error) throw Error(error.message)
  return String(data)
}
export async function joinAutomaticGame(code: string, team: string) {
  const s = await createClient(),
    { data, error } = await s.rpc('auto_ipl_join', { p_code: code, p_team: team })
  if (error) throw Error(error.message)
  return String(data)
}
