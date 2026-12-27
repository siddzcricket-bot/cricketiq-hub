'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveRevision } from '@/features/contributor/actions'
import { type RevisionContent, type Submission } from '@/features/contributor/data'
import ArticleBody from '@/components/articles/article-body'
import MarkdownEditor from '@/components/articles/markdown-editor'
import SeoPreview from '@/components/articles/seo-preview'
import SeoScoreCalculator from '@/components/articles/seo-score-calculator'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import { button, primary, field, panel, Notice } from '@/components/auction/ui'
const defaultContent: RevisionContent = {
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

export default function Editor({
  submission,
  categories,
  tags,
  userId,
}: {
  submission: Submission | null
  categories: { id: number; name: string }[]
  tags: { id: number; name: string }[]
  userId: string
}) {
  const initial = {
    ...defaultContent,
    ...Object.fromEntries(
      Object.entries(submission?.content ?? {}).filter(([, v]) => v !== null && v !== undefined),
    ),
    category_id: String(submission?.content.category_id ?? ''),
    tag_ids: (submission?.content.tag_ids ?? []).map(String),
  } as RevisionContent
  const [c, setC] = useState<RevisionContent>(initial)
  const [id, setId] = useState(submission?.id ?? null)
  const [version, setVersion] = useState(submission?.version ?? 0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const locked = ['submitted', 'in_review'].includes(submission?.status ?? '')
  const router = useRouter()
  const saving = useRef(false)
  const last = useRef(JSON.stringify(initial))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const change = (key: keyof RevisionContent, val: string | string[]) =>
    setC((prev) => ({ ...prev, [key]: val }))
  // Autosave is local for unsaved new drafts, then server-backed for saved drafts.
  // A version conflict is reported instead of overwriting another tab's work.
  useEffect(() => {
    if (locked) return
    try {
      const key = 'cricketiq-draft-' + userId + '-' + (submission?.id ?? 'new'),
        raw = localStorage.getItem(key)
      if (raw) {
        const cached = JSON.parse(raw)
        if (cached.version === (submission?.version ?? 0) && cached.content) {
          setTimeout(() => setC(cached.content), 0)
        }
      }
    } catch {}
  }, [locked, submission?.id, submission?.version, userId])
  useEffect(() => {
    if (locked || JSON.stringify(c) === last.current) return
    try {
      localStorage.setItem(
        'cricketiq-draft-' + userId + '-' + (id ?? 'new'),
        JSON.stringify({ version, content: c }),
      )
    } catch {}
    if (!id || busy || error) return
    timer.current = setTimeout(async () => {
      if (saving.current) return
      saving.current = true
      try {
        const r = await saveRevision(id, version, c, false)
        last.current = JSON.stringify(c)
        setVersion(r.version)
        setMessage('Draft autosaved')
        try {
          localStorage.removeItem('cricketiq-draft-' + userId + '-' + id)
        } catch {}
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        saving.current = false
      }
    }, 2500)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [c, id, version, locked, busy, error, userId])
  async function save(submit: boolean) {
    if (saving.current || locked) return
    saving.current = true
    setBusy(true)
    setError('')
    if (timer.current) clearTimeout(timer.current)
    try {
      const r = await saveRevision(id, version, c, submit)
      last.current = JSON.stringify(c)
      setId(r.id)
      setVersion(r.version)
      try {
        localStorage.removeItem('cricketiq-draft-' + userId + '-' + (id ?? 'new'))
      } catch {}
      setMessage(submit ? 'Submitted for review' : 'Draft saved')
      if (submit) router.push('/contributor')
      else if (!id) router.replace('/contributor/editor?id=' + r.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  async function upload(file: File) {
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError('Choose a JPG, PNG or WebP under 5 MB')
      return
    }
    setBusy(true)
    try {
      const s = createBrowserSupabase(),
        path = userId + '/' + crypto.randomUUID() + '.' + file.type.split('/')[1]
      const { error } = await s.storage.from('article-covers').upload(path, file)
      if (error) throw Error(error.message)
      change('cover_image_url', s.storage.from('article-covers').getPublicUrl(path).data.publicUrl)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <h1 className="text-3xl font-black">Article editor</h1>
          <p className="text-ink-400 capitalize">
            {submission?.status.replaceAll('_', ' ') ?? 'New draft'} ·{' '}
            {message || 'Write in Markdown'}
          </p>
        </div>
        <button className={button} onClick={() => setPreview(!preview)}>
          {preview ? 'Back to editor' : 'Preview article'}
        </button>
      </div>
      {submission?.feedback && <Notice>{submission.feedback}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {locked && (
        <Notice>
          Review in progress. This revision is read-only until the administrator makes a decision.
        </Notice>
      )}
      {preview ? (
        <article className={panel + ' space-y-4'}>
          <h2 className="text-3xl font-bold">{c.title || 'Untitled'}</h2>
          <p className="text-ink-400">{c.summary}</p>
          <ArticleBody markdown={c.body_markdown} />
        </article>
      ) : (
        <fieldset disabled={locked || busy} className={panel + ' space-y-4'}>
          <label className="block text-sm font-semibold">
            Title
            <input
              className={field + ' mt-1 block w-full'}
              maxLength={200}
              value={c.title}
              onChange={(e) => {
                const title = e.target.value
                setC((old) => ({
                  ...old,
                  title,
                  slug: submission?.article_id
                    ? old.slug
                    : !old.slug ||
                        old.slug ===
                          old.title
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '')
                      ? title
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, '')
                      : old.slug,
                }))
              }}
            />
          </label>
          <label className="block text-sm">
            URL slug
            <input
              className={field + ' mt-1 block w-full'}
              readOnly={!!submission?.article_id}
              maxLength={120}
              value={c.slug}
              onChange={(e) => change('slug', e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Summary
            <textarea
              className={field + ' mt-1 block w-full'}
              maxLength={2000}
              value={c.summary}
              onChange={(e) => change('summary', e.target.value)}
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm">
              Category
              <select
                className={field + ' mt-1 block w-full'}
                value={c.category_id}
                onChange={(e) => change('category_id', e.target.value)}
              >
                <option value="">Uncategorised</option>
                {categories.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Format
              <select
                className={field + ' mt-1 block w-full'}
                value={c.format ?? ''}
                onChange={(e) => change('format', e.target.value)}
              >
                {['general', 'test', 'odi', 't20i', 't20_league'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <label htmlFor="contributor-body" className="block mb-1 text-sm">
              Article body
            </label>
            <MarkdownEditor
              id="contributor-body"
              value={c.body_markdown}
              onChange={(value) => change('body_markdown', value)}
            />
          </div>
          <label className="block text-sm">
            Cover image URL
            <input
              className={field + ' mt-1 block w-full'}
              value={c.cover_image_url ?? ''}
              onChange={(e) => change('cover_image_url', e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Or upload a cover image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={field + ' mt-1 block w-full'}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void upload(file)
              }}
            />
          </label>
          <div>
            <p className="mb-2 font-semibold text-sm">Tags</p>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {tags.map((t) => (
                <label key={t.id} className="rounded border border-navy-700 p-2 text-sm">
                  <input
                    type="checkbox"
                    checked={c.tag_ids.includes(String(t.id))}
                    onChange={(e) =>
                      change(
                        'tag_ids',
                        e.target.checked
                          ? [...c.tag_ids, String(t.id)]
                          : c.tag_ids.filter((x) => x !== String(t.id)),
                      )
                    }
                  />{' '}
                  {t.name}
                </label>
              ))}
            </div>
          </div>
          <label className="block text-sm">
            SEO title
            <input
              className={field + ' mt-1 block w-full'}
              maxLength={200}
              value={c.seo_title ?? ''}
              onChange={(e) => change('seo_title', e.target.value)}
            />
          </label>
          <label className="block text-sm">
            SEO description
            <textarea
              className={field + ' mt-1 block w-full'}
              maxLength={500}
              value={c.seo_description ?? ''}
              onChange={(e) => change('seo_description', e.target.value)}
            />
          </label>
          <SeoPreview
            title={c.seo_title || c.title}
            description={c.seo_description || c.summary}
            slug={c.slug}
          />
          <SeoScoreCalculator
            onChange={(body) => change('body_markdown', body)}
            title={c.seo_title || c.title}
            description={c.seo_description || c.summary}
            slug={c.slug}
            markdown={c.body_markdown}
            coverImage={c.cover_image_url ?? ''}
          />
        </fieldset>
      )}
      {!locked && (
        <div className="flex gap-2">
          <button className={button} disabled={busy} onClick={() => void save(false)}>
            Save draft
          </button>
          <button className={primary} disabled={busy} onClick={() => void save(true)}>
            Submit for approval
          </button>
        </div>
      )}
    </div>
  )
}
