'use server'

import { createClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/features/admin/auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { revisionErrorMessage, SAVE_FAILED, type RevisionResult, type SaveMode } from './revision-result'

const value = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const refresh = () => {
  for (const path of [
    '/',
    '/articles',
    '/contributor',
    '/admin',
    '/admin/contributors',
    '/admin/users',
    '/admin/analytics',
  ])
    revalidatePath(path)
}
// RPC authorization is enforced on every call, not by client navigation.
export async function requestAccess(_previous: string, f: FormData) {
  if (value(f, 'intro').length < 10) return 'Please introduce yourself in at least 10 characters.'
  const s = await createClient()
  const { error } = await s.rpc('request_contributor', {
    p_intro: value(f, 'intro'),
    p_interests: value(f, 'interests'),
    p_sample: value(f, 'sample'),
  })
  if (error)
    return 'We couldn’t submit your application. Check your sign-in and application status before trying again.'
  refresh()
  return ''
}
export async function reviewAccess(f: FormData) {
  const { supabase: s } = await requireAdmin()
  const { error } = await s.rpc('manage_contributor', {
    p_user: value(f, 'user'),
    p_status: value(f, 'decision'),
    p_feedback: value(f, 'feedback'),
  })
  if (error) throw Error(error.message)
  refresh()
}
export async function updateUser(f: FormData) {
  const { supabase: s } = await requireAdmin()
  const { error } = await s.rpc('manage_editorial_user', {
    p_user: value(f, 'user'),
    p_role: value(f, 'role'),
    p_active: value(f, 'active') === 'true',
  })
  if (error) throw Error(error.message)
  refresh()
}
export async function saveAuthor(f: FormData) {
  const s = await createClient()
  const { error } = await s.rpc('save_public_author', {
    p_name: value(f, 'name'),
    p_bio: value(f, 'bio'),
    p_photo: value(f, 'photo_url'),
  })
  if (error) throw Error(error.message)
  refresh()
}
// Expected save failures are returned, not thrown as masked production React errors.
// The database functions independently enforce the caller's role and ownership.
export async function saveRevision(
  id: number | null,
  version: number,
  content: Record<string, unknown>,
  mode: SaveMode,
): Promise<RevisionResult> {
  if (!['draft', 'submit', 'publish'].includes(mode)) {
    return { ok: false, message: 'Invalid article action.' }
  }
  try {
    const s = await createClient()
    const args = { p_id: id, p_version: version, p_content: content }
    if (mode === 'publish') {
      const { data: isAdmin, error: roleError } = await s.rpc('is_admin')
      if (roleError) {
        console.error('[article-revision] role check failed', { code: roleError.code })
        return { ok: false, message: SAVE_FAILED }
      }
      if (isAdmin !== true) return { ok: false, message: 'Only administrators can publish directly.' }
    }
    const { data, error } = mode === 'publish'
      ? await s.rpc('publish_own_admin_article_revision', args)
      : await s.rpc('save_article_revision', { ...args, p_submit: mode === 'submit' })
    if (error) {
      console.error('[article-revision] save failed', { mode, code: error.code, message: error.message })
      return { ok: false, message: revisionErrorMessage(error) }
    }
    if (mode !== 'draft') {
      // The database has committed. Do not report a failed save if refreshing
      // a framework cache fails afterward (which could encourage a duplicate).
      try {
        refresh()
        if (mode === 'publish') revalidatePath('/articles/[slug]', 'page')
      } catch (error) {
        console.error('[article-revision] cache refresh failed', { mode, error })
      }
    }
    return { ok: true, ...(data as { id: number; version: number; status: string; slug?: string }) }
  } catch (error) {
    console.error('[article-revision] unexpected save failure', { mode, error })
    return { ok: false, message: SAVE_FAILED }
  }
}
export async function openRevision(f: FormData) {
  const s = await createClient()
  const { data, error } = await s.rpc('open_article_revision', {
    p_article: Number(value(f, 'article')),
  })
  if (error) throw Error(error.message)
  redirect('/contributor/editor?id=' + data)
}
export async function moderateRevision(f: FormData) {
  const { supabase: s } = await requireAdmin()
  const { error } = await s.rpc('review_article_revision', {
    p_id: Number(value(f, 'id')),
    p_version: Number(value(f, 'version')),
    p_decision: value(f, 'decision'),
    p_feedback: value(f, 'feedback'),
  })
  if (error) throw Error(error.message)
  refresh()
  revalidatePath('/articles/[slug]', 'page')
}
export async function markNotifications() {
  const s = await createClient()
  const { error } = await s.rpc('mark_editorial_notifications')
  if (error) throw Error(error.message)
  revalidatePath('/contributor')
}
export async function bookmarkArticle(id: string, save: boolean) {
  const s = await createClient()
  const { error } = await s.rpc('toggle_article_bookmark', { p_article: Number(id), p_save: save })
  if (error) throw Error(error.message)
  revalidatePath('/bookmarks')
}
