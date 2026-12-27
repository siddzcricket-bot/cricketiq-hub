'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readSettings } from '@/features/articles/editorial-blocks'
import { requireAdmin } from './auth'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const val = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ARTICLE_FORMATS = ['test', 'odi', 't20i', 't20_league', 'general']
const SLUG_TAKEN_MESSAGE = 'This URL slug already exists in another article. Please update it.'

export type ArticleFormState = {
  error?: string
  fieldErrors?: { slug?: string }
  slugSuggestion?: string
  values?: Record<string, string>
  tagIds?: string[]
}

function revalidateArticles() {
  revalidatePath('/')
  revalidatePath('/articles')
  revalidatePath('/articles/[slug]', 'page')
  revalidatePath('/admin')
  revalidatePath('/admin/articles')
}

// Is this slug used by a different article? (id = the article being edited, if any.)
async function isSlugTaken(supabase: SupabaseClient, slug: string, id: string): Promise<boolean> {
  const query = supabase.from('articles').select('id').eq('slug', slug)
  const { data, error } = await (id ? query.neq('id', id) : query).limit(1)
  if (error) throw new Error('Could not check the URL slug')
  return (data ?? []).length > 0
}

// Finds a free alternative such as "my-title-2".
async function suggestSlug(supabase: SupabaseClient, slug: string): Promise<string> {
  const { data } = await supabase
    .from('articles')
    .select('slug')
    .like('slug', `${slug}-%`)
    .limit(500)
  const used = new Set(((data ?? []) as { slug: string }[]).map((row) => row.slug))
  for (let n = 2; n < 1000; n++) {
    if (!used.has(`${slug}-${n}`)) return `${slug}-${n}`
  }
  return `${slug}-${Date.now()}`
}

// Creates or updates an article (and its tags). Returns errors to show in the form,
// or redirects to the article list on success.
export async function saveArticle(_prev: ArticleFormState, f: FormData): Promise<ArticleFormState> {
  const { supabase, user } = await requireAdmin()

  const values: Record<string, string> = {}
  for (const key of [
    'id',
    'title',
    'slug',
    'summary',
    'body_markdown',
    'category_id',
    'format',
    'cover_image_url',
    'seo_title',
    'seo_description',
  ]) {
    values[key] = val(f, key)
  }
  const tagIds = [
    ...new Set(
      f
        .getAll('tag_id')
        .map(String)
        .filter((t) => /^\d{1,9}$/.test(t)),
    ),
  ]
  const requestedStatus = val(f, 'status')
  const status = requestedStatus === 'scheduled' ? 'draft' : requestedStatus
  const schedule = val(f, 'scheduled_at')
  const scheduledAt = requestedStatus === 'scheduled' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(schedule) ? Date.parse(schedule+'+05:30') : NaN

  const fail = (error: string): ArticleFormState => ({ error, values, tagIds })
  const failSlug = (message: string, slugSuggestion?: string): ArticleFormState => ({
    fieldErrors: { slug: message },
    slugSuggestion,
    values,
    tagIds,
  })

  if (!values.title || values.title.length > 200)
    return fail('Enter a title (up to 200 characters).')
  if (!SLUG.test(values.slug)) {
    return failSlug(
      'The URL slug may only contain lowercase letters, numbers and single hyphens, for example "my-first-article".',
    )
  }
  if (!['draft', 'published'].includes(status)) return fail('Invalid status.')
  if (requestedStatus === 'scheduled' && (!Number.isFinite(scheduledAt) || scheduledAt <= Date.now())) return fail('Select a future publication date and time.')
  if (values.id && !/^\d{1,9}$/.test(values.id)) return fail('Invalid article.')
  if (values.category_id && !/^\d{1,9}$/.test(values.category_id)) return fail('Invalid category.')
  if (values.format && !ARTICLE_FORMATS.includes(values.format)) return fail('Invalid format.')
  if (values.cover_image_url) {
    try {
      const url = new URL(values.cover_image_url)
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('bad protocol')
    } catch {
      return fail('The cover image must be a web address starting with http:// or https://.')
    }
  }

  // The slug must be unique across all articles. This check runs here on the server.
  if (await isSlugTaken(supabase, values.slug, values.id)) {
    return failSlug(SLUG_TAKEN_MESSAGE, await suggestSlug(supabase, values.slug))
  }

  // Keep the original publish date when editing; set it the first time an article is published.
  let publishedAt: string | null = null
  if (values.id) {
    const existing = await supabase
      .from('articles')
      .select('published_at,status')
      .eq('id', values.id)
      .single()
    if (existing.error) return fail('That article no longer exists.')
    if (requestedStatus === 'scheduled' && existing.data.status === 'published') return fail('A published article cannot be scheduled as a draft.')
    publishedAt = existing.data.published_at
  }
  if (status === 'published' && !publishedAt) publishedAt = new Date().toISOString()

  const settings = readSettings(values.body_markdown)
  const row = {
    is_featured: settings.featured ?? false,
    is_breaking: settings.breaking ?? false,
    title: values.title,
    slug: values.slug,
    status,
    summary: values.summary,
    body_markdown: values.body_markdown,
    category_id: values.category_id ? Number(values.category_id) : null,
    format: values.format || null,
    cover_image_url: values.cover_image_url || null,
    seo_title: values.seo_title || null,
    seo_description: values.seo_description || null,
    published_at: publishedAt,
    scheduled_at: requestedStatus === 'scheduled' ? new Date(scheduledAt).toISOString() : null,
    updated_at: new Date().toISOString(),
  }

  let articleId: number
  if (values.id) {
    const { error } = await supabase.from('articles').update(row).eq('id', values.id)
    if (error) {
      // 23505 = the database's own unique rule caught a duplicate (two saves at the same moment).
      return error.code === '23505'
        ? failSlug(SLUG_TAKEN_MESSAGE, await suggestSlug(supabase, values.slug))
        : fail(error.message)
    }
    articleId = Number(values.id)
  } else {
    const { data, error } = await supabase
      .from('articles')
      .insert({ ...row, author_id: user.id })
      .select('id')
      .single()
    if (error) {
      return error.code === '23505'
        ? failSlug(SLUG_TAKEN_MESSAGE, await suggestSlug(supabase, values.slug))
        : fail(error.message)
    }
    articleId = data.id
  }

  // Replace the article's tags with the ticked ones.
  const removed = await supabase.from('article_tags').delete().eq('article_id', articleId)
  if (removed.error)
    return fail(
      'The article was saved, but its tags could not be updated. Open it from the list to retry.',
    )

  if (tagIds.length > 0) {
    const added = await supabase
      .from('article_tags')
      .insert(tagIds.map((tag) => ({ article_id: articleId, tag_id: Number(tag) })))
    if (added.error)
      return fail(
        'The article was saved, but its tags could not be updated. Open it from the list to retry.',
      )
  }

  revalidateArticles()
  redirect('/admin/articles?notice=saved')
}

// Publishes or unpublishes an article straight from the list.
export async function setArticleStatus(f: FormData) {
  const { supabase } = await requireAdmin()
  const id = val(f, 'id')
  const status = val(f, 'status')
  if (!/^\d{1,9}$/.test(id) || !['draft', 'published'].includes(status))
    throw new Error('Invalid request')

  const existing = await supabase.from('articles').select('published_at').eq('id', id).single()
  if (existing.error) throw new Error('Article not found')

  const publishedAt =
    existing.data.published_at ?? (status === 'published' ? new Date().toISOString() : null)

  const { error } = await supabase
    .from('articles')
    .update({ status, scheduled_at: null, published_at: publishedAt, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)

  revalidateArticles()
}

// Permanently deletes an article. Its tag links are removed automatically.
export async function deleteArticle(f: FormData) {
  const { supabase } = await requireAdmin()
  const id = val(f, 'id')
  if (!/^\d{1,9}$/.test(id)) throw new Error('Invalid request')

  const { error } = await supabase.from('articles').delete().eq('id', id)
  if (error) throw new Error(error.message)

  revalidateArticles()
  redirect('/admin/articles?notice=deleted')
}

// Maintain article taxonomy through the protected admin workflow.
export async function saveCategory(f: FormData) {
  const { supabase } = await requireAdmin()
  const kind = val(f, 'kind'),
    name = val(f, 'name'),
    slug = val(f, 'slug'),
    id = val(f, 'id')
  if (
    !name ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    !['article', 'quiz', 'tag'].includes(kind)
  )
    throw new Error('Invalid category')
  const table =
    kind === 'article' ? 'article_categories' : kind === 'quiz' ? 'quiz_categories' : 'tags'
  const row = {
    name,
    slug,
    ...(kind === 'tag' ? {} : { is_active: f.get('active') === 'on' }),
    ...(kind === 'quiz' ? { type: val(f, 'type') } : {}),
  }
  const result = id
    ? await supabase.from(table).update(row).eq('id', id)
    : await supabase.from(table).insert(row)
  if (result.error) throw new Error(result.error.message)
  revalidatePath('/admin/categories')
}

// Change profile availability; this does not revoke existing authentication sessions.
export async function setAccount(f: FormData) {
  const { supabase, user } = await requireAdmin()
  const id = val(f, 'id')
  if (id === user.id) throw new Error('Cannot deactivate your own account')
  const { error } = await supabase
    .from('profiles')
    .update({ is_active: val(f, 'active') === 'true' })
    .eq('id', id)
    .eq('role', 'user')
  if (error) throw new Error(error.message)
  revalidatePath('/admin/users')
}

// Deleting a tag removes only its article links; articles themselves are retained.
export async function manageTag(f: FormData) {
  const { supabase } = await requireAdmin()
  const id = val(f, 'id'),
    action = val(f, 'action'),
    name = val(f, 'name'),
    slug = val(f, 'slug')
  if (action === 'delete') {
    if (!/^\d{1,12}$/.test(id)) throw Error('Invalid tag')
    const { error } = await supabase.from('tags').delete().eq('id', id)
    if (error) throw Error(error.message)
  } else {
    if (!name || name.length > 100 || !SLUG.test(slug) || slug.length > 100)
      throw Error('Invalid tag name or slug')
    const { error } = id
      ? await supabase.from('tags').update({ name, slug }).eq('id', id)
      : await supabase.from('tags').insert({ name, slug })
    if (error) throw Error(error.message)
  }
  revalidatePath('/admin/tags')
  revalidateArticles()
}
