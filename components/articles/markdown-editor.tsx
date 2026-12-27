'use client'

import { useRef, useState } from 'react'
import { Bold, Italic, Heading2, Heading3, Quote, List, Link2, Eye } from 'lucide-react'
import { parseSocialPost, type SocialPlatform } from '@/features/articles/social-embeds'
import ArticleBody from './article-body'

type Props = {
  id: string
  name?: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
}
const button =
  'inline-flex items-center gap-1.5 rounded-md border border-navy-700 px-2.5 py-2 text-xs font-semibold hover:border-blue-500 hover:bg-navy-800'

export default function MarkdownEditor({ id, name, value, onChange, maxLength = 100000 }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const selection = useRef({ start: 0, end: 0 })
  const [social, setSocial] = useState<SocialPlatform | 'Embed' | null>(null)
  const [snippet, setSnippet] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  function remember() {
    const el = textarea.current
    if (el) selection.current = { start: el.selectionStart, end: el.selectionEnd }
  }
  function replace(
    text: string,
    start: number,
    end: number,
    selectStart = text.length,
    selectEnd = selectStart,
  ) {
    const next = value.slice(0, start) + text + value.slice(end)
    if (next.length > maxLength) {
      setError('Article text exceeds the maximum length.')
      return false
    }
    onChange(next)
    setError('')
    requestAnimationFrame(() => {
      textarea.current?.focus()
      textarea.current?.setSelectionRange(start + selectStart, start + selectEnd)
      remember()
    })
    return true
  }
  function format(before: string, after: string, placeholder: string, block = false) {
    remember()
    const { start, end } = selection.current
    const selected = value.slice(start, end) || placeholder
    const prefix = block && start > 0 && !value.slice(0, start).endsWith('\n\n') ? '\n\n' : ''
    const suffix = block ? '\n\n' : ''
    const text =
      prefix +
      before +
      (before === '> *' ? selected.replace(/\n/g, ' *\n> *') : selected) +
      after +
      suffix
    replace(
      text,
      start,
      end,
      prefix.length + before.length,
      prefix.length + before.length + selected.length,
    )
  }
  function insertPost() {
    const post = parseSocialPost(snippet)
    if (!post || (social !== 'Embed' && post.platform !== social)) {
      setError(
        social === 'Embed'
          ? 'Use a supported public iframe or post URL: YouTube, Vimeo, Flourish, Datawrapper, Google published documents, X, Facebook or Instagram. Scripts and unsupported sites are not accepted.'
          : 'Paste a public ' + social + ' post URL or its official embed code.',
      )
      return
    }
    const { start, end } = selection.current
    if (!replace('\n\n[[embed:' + post.url + ']]\n\n', start, end)) return
    setSocial(null)
    setSnippet('')
  }
  return (
    <div className="overflow-hidden rounded-xl border border-navy-700 bg-navy-950">
      <div className="flex flex-wrap gap-1.5 border-b border-navy-700 bg-navy-900 p-2">
        <fieldset disabled={preview} className="contents disabled:opacity-50">
          <button
            type="button"
            className={button}
            onClick={() => format('## ', '', 'Section title', true)}
          >
            <Heading2 size={15} /> Heading
          </button>
          <button
            type="button"
            className={button}
            onClick={() => format('### ', '', 'Mini title', true)}
          >
            <Heading3 size={15} /> Mini title
          </button>
          <button type="button" className={button} onClick={() => format('**', '**', 'Bold text')}>
            <Bold size={15} /> Bold
          </button>
          <button type="button" className={button} onClick={() => format('*', '*', 'Italic text')}>
            <Italic size={15} /> Italic
          </button>
          <button
            type="button"
            className={button}
            onClick={() => format('> *', '*', 'Quotation', true)}
          >
            <Quote size={15} /> Quote
          </button>
          <button
            type="button"
            className={button}
            onClick={() => format('- ', '', 'List item', true)}
          >
            <List size={15} /> List
          </button>
          <button
            type="button"
            className={button}
            onClick={() => format('[', '](https://example.com)', 'Link text')}
          >
            <Link2 size={15} /> Link
          </button>
          {(['X', 'Facebook', 'Instagram', 'Embed'] as const).map((platform) => (
            <button
              key={platform}
              type="button"
              className={button}
              onClick={() => {
                remember()
                setSocial(platform)
                setSnippet('')
                setError('')
              }}
            >
              {platform === 'Embed' ? 'Embed' : '+ ' + platform + ' post'}
            </button>
          ))}
        </fieldset>
        <button
          type="button"
          className={button}
          aria-pressed={preview}
          onClick={() => {
            setPreview(!preview)
            setSocial(null)
            setError('')
          }}
        >
          <Eye size={15} />
          {preview ? 'Edit text' : 'Preview'}
        </button>
      </div>
      {social && (
        <div className="space-y-2 border-b border-navy-700 bg-navy-900 p-3">
          <label htmlFor={id + '-embed'} className="block font-semibold text-sm">
            {social === 'Embed'
              ? 'Insert embedded content at your cursor'
              : 'Insert ' + social + ' post at your cursor'}
          </label>
          <textarea
            id={id + '-embed'}
            value={snippet}
            onChange={(e) => setSnippet(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-navy-700 bg-navy-950 p-2 text-sm"
            placeholder={
              social === 'Embed'
                ? 'Paste an iframe embed tag or supported public URL'
                : 'Paste the post URL or official embed HTML'
            }
          />
          {social === 'Embed' && (
            <p className="text-xs text-ink-400">
              Supports YouTube, Vimeo, Flourish, Datawrapper, published Google documents and
              supported social posts. Only the validated URL is saved.
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" className={button} onClick={insertPost}>
              {social === 'Embed' ? 'Insert embed' : 'Insert post'}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setSocial(null)
                setError('')
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="p-2 text-sm text-red-400">
          {error}
        </p>
      )}
      <textarea
        ref={textarea}
        id={id}
        name={name}
        value={value}
        maxLength={maxLength}
        rows={18}
        onChange={(e) => onChange(e.target.value)}
        onSelect={remember}
        onBlur={remember}
        className={
          'w-full resize-y bg-navy-950 p-4 font-mono text-sm outline-none focus:ring-1 focus:ring-blue-500 ' +
          (preview ? 'hidden' : '')
        }
      />
      {preview && (
        <div className="min-h-40 p-4">
          <ArticleBody markdown={value} />
        </div>
      )}
      <p className="border-t border-navy-700 p-2 text-xs text-ink-400">
        Select text or place your cursor before using a toolbar button.{' '}
        {value.length.toLocaleString()} characters.
      </p>
    </div>
  )
}
