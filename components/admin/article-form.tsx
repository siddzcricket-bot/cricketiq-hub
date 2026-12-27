'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import MarkdownEditor from '@/components/articles/markdown-editor'
import SeoPreview from '@/components/articles/seo-preview'
import SeoScoreCalculator from '@/components/articles/seo-score-calculator'
import { saveArticle, type ArticleFormState } from '@/features/admin/actions'
import { FORMAT_OPTIONS } from '@/features/articles/filters'

export type ArticleFormArticle = {
  id: number
  title: string
  slug: string
  summary: string | null
  body_markdown: string
  cover_image_url: string | null
  seo_title: string | null
  seo_description: string | null
  category_id: number | null
  format: string | null
  status: string
  scheduled_at?: string | null
}

type Props = {
  article?: ArticleFormArticle
  categories: { id: number; name: string }[]
  tags: { id: number; name: string }[]
  selectedTagIds: number[]
}

const field =
  'w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 text-sm outline-none focus:border-blue-500'
const label = 'mb-1 block text-sm text-ink-400'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

export default function ArticleForm({ article, categories, tags, selectedTagIds }: Props) {
  const [state, formAction, pending] = useActionState<ArticleFormState, FormData>(saveArticle, {})

  // After a failed save, show what the admin typed instead of the saved values.
  const initial: Record<string, string> = {
    id: article ? String(article.id) : '',
    title: article?.title ?? '',
    slug: article?.slug ?? '',
    summary: article?.summary ?? '',
    body_markdown: article?.body_markdown ?? '',
    category_id: article?.category_id ? String(article.category_id) : '',
    format: article?.format ?? '',
    cover_image_url: article?.cover_image_url ?? '',
    seo_title: article?.seo_title ?? '',
    seo_description: article?.seo_description ?? '',
  }
  const v = state.values ?? initial
  const checkedTags = new Set(state.tagIds ?? selectedTagIds.map(String))

  const [coverImage, setCoverImage] = useState(v.cover_image_url)
  const [body, setBody] = useState(v.body_markdown)
  const [seoTitle, setSeoTitle] = useState(v.seo_title)
  const [seoDescription, setSeoDescription] = useState(v.seo_description)
  const [summary, setSummary] = useState(v.summary)
  const [title, setTitle] = useState(v.title)
  const [slug, setSlug] = useState(v.slug)
  // New articles suggest a slug from the title until the slug is edited by hand.
  // Existing articles never change their slug on their own, so published links keep working.
  const [slugEdited, setSlugEdited] = useState(Boolean(article))

  // The slug error disappears as soon as the slug is changed.
  const slugError =
    state.fieldErrors?.slug && slug === state.values?.slug ? state.fieldErrors.slug : undefined
  const suggestion = slugError ? state.slugSuggestion : undefined

  return (
    <form action={formAction} className="grid gap-6 lg:grid-cols-3">
      <input type="hidden" name="id" value={v.id} />

      <div className="space-y-5 lg:col-span-2">
        <div>
          <label htmlFor="title" className={label}>
            Title
          </label>
          <input
            id="title"
            name="title"
            required
            maxLength={200}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (!slugEdited) setSlug(slugify(event.target.value))
            }}
            className={field}
          />
        </div>

        <div>
          <label htmlFor="slug" className={label}>
            URL slug {slugEdited ? '' : '(suggested from the title; you can edit it)'}
          </label>
          <input
            id="slug"
            name="slug"
            required
            value={slug}
            aria-invalid={slugError ? true : undefined}
            aria-describedby={slugError ? 'slug-error' : undefined}
            onChange={(event) => {
              setSlugEdited(true)
              setSlug(event.target.value)
            }}
            className={`${field} ${slugError ? 'border-red-500' : ''}`}
          />
          {slugError && (
            <div id="slug-error" role="alert" className="mt-1 text-sm text-red-400">
              <p>{slugError}</p>
              {suggestion && (
                <p className="mt-1">
                  Try{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setSlugEdited(true)
                      setSlug(suggestion)
                    }}
                    className="font-semibold text-blue-400 cricket-inline-action"
                  >
                    {suggestion}
                  </button>{' '}
                  instead.
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="summary" className={label}>
            Summary
          </label>
          <textarea
            id="summary"
            name="summary"
            rows={3}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            className={field}
          />
        </div>

        <div>
          <label htmlFor="body_markdown" className={label}>
            Article text (Markdown)
          </label>
          <MarkdownEditor id="body_markdown" name="body_markdown" value={body} onChange={setBody} />
        </div>
      </div>

      <aside className="space-y-5">
        <div className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <p className="text-sm text-ink-400">
            Current status: <strong className="text-white">{article?.status ?? 'new'}</strong>
          </p>
          <button
            type="submit"
            name="status"
            value="published"
            disabled={pending}
            className="w-full rounded-md bg-orange-500 px-4 py-2 font-semibold text-white transition hover:bg-orange-400 disabled:opacity-60"
          >
            {pending ? 'Saving…' : 'Save & publish'}
          </button>
          <button
            type="submit"
            name="status"
            value="draft"
            disabled={pending}
            className="w-full rounded-md border border-navy-700 px-4 py-2 font-semibold transition hover:bg-navy-800 disabled:opacity-60"
          >
            Save as draft
          </button>
          {article?.status !== 'published' && <div className="space-y-2 border-t border-navy-700 pt-3">
            <label className={label}>Schedule publication (India time)<input name="scheduled_at" type="datetime-local" defaultValue={article?.scheduled_at ? new Date(Date.parse(article.scheduled_at)+19800000).toISOString().slice(0,16) : ''} className={field}/></label>
            <button type="submit" name="status" value="scheduled" disabled={pending} className="w-full rounded border border-navy-700 px-3 py-2 font-semibold hover:border-blue-500">Schedule publication</button>
            <p className="text-xs text-ink-400">Saving as draft cancels the schedule.</p>
          </div>}
          {article && <div className="flex flex-wrap gap-3 text-sm text-blue-400"><Link href={'/admin/articles/'+article.id+'/history'}>Revision history</Link><Link href={'/admin/articles/'+article.id+'/preview'}>Private preview</Link></div>}
          <Link
            href="/admin/articles"
            className="block text-center text-sm text-blue-400 hover:text-blue-300"
          >
            Cancel
          </Link>
          {state.error && (
            <p role="alert" className="text-sm text-red-400">
              {state.error}
            </p>
          )}
          {slugError && (
            <p role="alert" className="text-sm text-red-400">
              Not saved: fix the URL slug.
            </p>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div>
            <label htmlFor="category_id" className={label}>
              Category
            </label>
            <select
              id="category_id"
              name="category_id"
              defaultValue={v.category_id}
              className={field}
            >
              <option value="">None</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="format" className={label}>
              Format
            </label>
            <select id="format" name="format" defaultValue={v.format} className={field}>
              <option value="">None</option>
              {FORMAT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className={label}>Tags</legend>
            {tags.length === 0 ? (
              <p className="text-sm text-ink-400">
                No tags yet.{' '}
                <Link href="/admin/categories" className="text-blue-400">
                  Create some
                </Link>
                .
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <label
                    key={tag.id}
                    className="flex items-center gap-1.5 rounded-full border border-navy-700 px-3 py-1 text-sm"
                  >
                    <input
                      type="checkbox"
                      name="tag_id"
                      value={tag.id}
                      defaultChecked={checkedTags.has(String(tag.id))}
                    />
                    {tag.name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        </div>

        <div className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div>
            <label htmlFor="cover_image_url" className={label}>
              Cover image address (optional)
            </label>
            <input
              id="cover_image_url"
              name="cover_image_url"
              value={coverImage}
              onChange={(event) => setCoverImage(event.target.value)}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="seo_title" className={label}>
              SEO title (optional)
            </label>
            <input
              id="seo_title"
              name="seo_title"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              className={field}
            />
          </div>
          <div>
            <label htmlFor="seo_description" className={label}>
              SEO description (optional)
            </label>
            <textarea
              id="seo_description"
              name="seo_description"
              rows={3}
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              className={field}
            />
          </div>
          <SeoPreview
            title={seoTitle || title}
            description={seoDescription || summary}
            slug={slug}
          />
          <SeoScoreCalculator
            onChange={setBody} admin
            title={seoTitle || title}
            description={seoDescription || summary}
            slug={slug}
            markdown={body}
            coverImage={coverImage}
          />
        </div>
      </aside>
    </form>
  )
}
