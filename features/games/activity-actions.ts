'use server'

import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/features/admin/auth'
import { revalidatePath } from 'next/cache'
import { validDate } from '@/features/content-admin/model'
export type DailyOption = { id: number; text: string }
export type DailyQuestion = { id: number; question: string; options: DailyOption[] }
export type DailyAnswer = {
  question: string
  selected: number
  correct: number
  options: DailyOption[]
  explanation: string
}
export type DailyResult = { score: number; total: number; answers: DailyAnswer[] }
export type DailyGame = { date: string; questions: DailyQuestion[]; result: DailyResult | null }
export type DailyLeader = { name: string; score: number; total: number; days: number }
export type DailyLeaderboards = {
  today: DailyLeader[]
  week: DailyLeader[]
  streak: number
  signedIn: boolean
}
export async function startDaily() {
  const s = await createClient(),
    { data, error } = await s.rpc('daily_get')
  if (error) throw Error(error.message)
  return data as DailyGame
}
export async function finishDaily(date: string, answers: number[]) {
  const s = await createClient()
  if (
    !validDate(date) ||
    answers.length > 10 ||
    answers.some((x) => !Number.isSafeInteger(x) || x < 1)
  )
    throw Error('Invalid answers')
  const { data, error } = await s.rpc('daily_finish', { p_date: date, p_answers: answers })
  if (error) throw Error(error.message)
  return data as DailyResult
}
export async function dailyRankings(): Promise<DailyLeaderboards> {
  const s = await createClient(),
    {
      data: { user },
    } = await s.auth.getUser()
  const [today, week, streak] = await Promise.all([
    s.rpc('daily_leaderboard', { p_week: false }),
    s.rpc('daily_leaderboard', { p_week: true }),
    user ? s.rpc('daily_my_streak') : Promise.resolve({ data: 0, error: null }),
  ])
  if (today.error || week.error || streak.error)
    throw Error(today.error?.message ?? week.error?.message ?? streak.error?.message)
  return {
    today: today.data ?? [],
    week: week.data ?? [],
    streak: Number(streak.data ?? 0),
    signedIn: !!user,
  }
}
export async function recordGuessStart(
  id: string,
  mode: string,
  selection: string,
  difficulty: string,
) {
  const s = await createClient(),
    {
      data: { user },
    } = await s.auth.getUser()
  if (!user) return
  const { error } = await s.rpc('record_guess_start', {
    p_id: id,
    p_mode: mode,
    p_selection: selection.slice(0, 80),
    p_difficulty: difficulty,
  })
  if (error) throw Error(error.message)
}
export async function recordGuessResult(
  id: string,
  mode: string,
  selection: string,
  difficulty: string,
  responses: { hintIds: number[]; correct: boolean; revealed: number }[],
) {
  const s = await createClient(),
    {
      data: { user },
    } = await s.auth.getUser()
  if (!user) return // Guests can play, but no personally identifying telemetry is stored.
  if (responses.length < 1 || responses.length > 100) return
  const { error } = await s.rpc('record_guess_round', {
    p_id: id,
    p_mode: mode,
    p_selection: selection.slice(0, 80),
    p_difficulty: difficulty,
    p_responses: responses,
  })
  if (error) throw Error(error.message)
}
export async function scheduleDaily(
  _state: { error?: string; message?: string },
  form: FormData,
): Promise<{ error?: string; message?: string }> {
  const { supabase } = await requireAdmin()
  const date = String(form.get('date') ?? ''),
    difficulty = String(form.get('difficulty') ?? ''),
    category = String(form.get('category') ?? '')
  const ids = String(form.get('question_ids') ?? '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)
  if (
    !validDate(date) ||
    ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
    (category && !/^[1-9]\d{0,14}$/.test(category))
  )
    return { error: 'Enter a valid date, category and question IDs.' }
  const { error } = await supabase.rpc('admin_daily_schedule', {
    p_date: date,
    p_category: category ? Number(category) : null,
    p_difficulty: difficulty || null,
    p_ids: ids,
  })
  if (error) return { error: error.message }
  revalidatePath('/admin/daily')
  return { message: 'Daily Challenge schedule saved.' }
}
