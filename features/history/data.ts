import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
export type HistoryEvent = {
  id: number
  event_date: string
  title: string
  description: string
  category: string
  image_url: string | null
  source_url: string | null
  is_published: boolean
}
export const HISTORY_CATEGORIES = [
  'History',
  'Record',
  'Birthday',
  'Debut',
  'Retirement',
  'Historic match',
  'Milestone',
] as const
export function todayInIndia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
export const historyForDate = cache(async (date: string) => {
  const [, m, d] = date.split('-').map(Number)
  const { data, error } = await createPublicClient().rpc('history_for_day', {
    p_month: m,
    p_day: d,
  })
  if (error) throw Error(error.message)
  return (data ?? []) as HistoryEvent[]
})
export const historyPage = cache(async (page: number, category: string, q: string) => {
  let request = createPublicClient()
    .from('cricket_history_events')
    .select('id,event_date,title,description,category,image_url,source_url,is_published', {
      count: 'exact',
    })
    .eq('is_published', true)
    .is('deleted_at', null)
    .order('event_date', { ascending: false })
    .range((page - 1) * 24, page * 24 - 1)
  if (category) request = request.eq('category', category)
  if (q) request = request.ilike('title', '%' + q.replace(/[%_]/g, ' ').slice(0, 100) + '%')
  const { data, count, error } = await request
  if (error) throw Error(error.message)
  return { events: (data ?? []) as HistoryEvent[], total: count ?? 0 }
})
