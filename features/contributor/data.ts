import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
export type RevisionContent = {
  title: string
  slug: string
  summary: string
  body_markdown: string
  category_id: string
  format: string
  cover_image_url: string
  seo_title: string
  seo_description: string
  tag_ids: string[]
}
export type Submission = {
  id: number
  author_id: string
  article_id: number | null
  status: string
  content: Partial<RevisionContent>
  version: number
  feedback: string
  updated_at: string
  submitted_at: string | null
}
export type AnalyticsRow = {
  id: number
  title: string
  slug: string
  status: string
  author: string
  category: string
  view_count: number
  views: number
  readers: number
  created_at: string
  published_at: string | null
}
export type Analytics = {
  totalViews: number
  periodViews: number
  readers: number
  previousViews: number
  articles: AnalyticsRow[]
  daily: { date: string; views: number }[]
}
export const emptyRevision: RevisionContent = {
  title: '',
  slug: '',
  summary: '',
  body_markdown: '',
  category_id: '',
  format: 'general',
  cover_image_url: '',
  seo_title: '',
  seo_description: '',
  tag_ids: [],
}
export async function signedIn(returnTo = '/contributor') {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=' + encodeURIComponent(returnTo))
  const { data: allowed } = await supabase.rpc('is_contributor')
  return { supabase, user, allowed: allowed === true }
}
export async function requireContributor(returnTo = '/contributor') {
  const result = await signedIn(returnTo)
  if (!result.allowed) redirect('/contributor')
  return result
}
export function istToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
export function analyticsDates(from?: string, to?: string) {
  const today = istToday(),
    end = /^\d{4}-\d{2}-\d{2}$/.test(to ?? '') && !Number.isNaN(Date.parse(to!)) ? to! : today
  const fallback = new Date(Date.parse(end) - 29 * 86400000).toISOString().slice(0, 10)
  const start =
    /^\d{4}-\d{2}-\d{2}$/.test(from ?? '') && !Number.isNaN(Date.parse(from!)) ? from! : fallback
  return start <= end && Date.parse(end) - Date.parse(start) <= 366 * 86400000
    ? { from: start, to: end }
    : { from: fallback, to: end }
}
