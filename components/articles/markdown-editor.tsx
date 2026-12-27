'use client'

import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, Heading2, Heading3, Quote, List, Link2, Eye } from 'lucide-react'
import { parseSocialPost, type SocialPlatform } from '@/features/articles/social-embeds'
import { safeArticleUrl, visibleBody, readSettings, withSettings } from '@/features/articles/editorial-blocks'
import BlockInsert from './block-insert'
import VisualEditor from './visual-editor'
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

export default function MarkdownEditor({ id, name, value: storedValue, onChange: saveValue, maxLength = 100000 }: Props) {
  const value = visibleBody(storedValue)
  const onChange = (next: string) => saveValue(storedValue.startsWith('[[editorial:') ? withSettings(next, readSettings(storedValue)) : next)
  const [visual,setVisual] = useState(false)
  const [link, setLink] = useState(false)
  const [linkText, setLinkText] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [suggestions,setSuggestions]=useState<{title:string;slug:string}[]>([])
  useEffect(()=>{
    if(!link || linkText.trim().length<3)return
    const controller=new AbortController()
    const timer=setTimeout(()=>{fetch('/api/articles/link-suggestions?q='+encodeURIComponent(linkText.trim()),{signal:controller.signal}).then(r=>r.ok?r.json():[]).then(setSuggestions).catch(()=>{})},400)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[link,linkText])
  const [block, setBlock] = useState<string | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [find, setFind] = useState(false)
  const [search, setSearch] = useState('')
  const [replacement, setReplacement] = useState('')
  const [undo, setUndo] = useState<string[]>([])
  const [redo, setRedo] = useState<string[]>([])
  function change(next: string) { setUndo(old=>[...old.slice(-39),value]); setRedo([]); onChange(next) }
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
    change(next)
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
  if (visual) return <div className="rounded-xl border border-navy-700 bg-navy-950">{name && <input type="hidden" name={name} value={storedValue} />}<VisualEditor value={value} onChange={change} close={()=>setVisual(false)}/></div>
  return (
    <div className={(fullscreen ? "fixed inset-2 z-50 overflow-auto " : "overflow-hidden ") + "rounded-xl border border-navy-700 bg-navy-950"}>
      <div className="flex flex-wrap gap-1.5 border-b border-navy-700 bg-navy-900 p-2">
        <button type="button" className={button} onClick={()=>setVisual(true)}>Visual editor</button>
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
            onClick={() => { remember(); setLinkText(value.slice(selection.current.start, selection.current.end)); setLinkUrl(''); setSuggestions([]); setLink(true); setSocial(null); setBlock(null); setError('') }}
          >
            <Link2 size={15} /> Link
          </button>
          <button type="button" className={button} onClick={()=>format('1. ', '', 'List item', true)}>Numbered list</button>
          <button type="button" className={button} onClick={()=>{remember();replace('\n\n---\n\n',selection.current.start,selection.current.end)}}>Separator</button>
          <button type="button" className={button} onClick={()=>{remember();replace('\n\n[[toc]]\n\n',selection.current.start,selection.current.end)}}>Contents</button>
          <button type="button" className={button} onClick={()=>{remember();setBlock('Game');setLink(false);setSocial(null)}}>+ Content block</button>
          <button type="button" className={button} onClick={()=>{remember();setBlock('Table');setLink(false);setSocial(null);setError('')}}>+ Table</button>
          <button type="button" className={button} disabled={!undo.length} onClick={()=>{setRedo(r=>[value,...r]);onChange(undo[undo.length-1]);setUndo(u=>u.slice(0,-1))}}>Undo</button>
          <button type="button" className={button} disabled={!redo.length} onClick={()=>{setUndo(u=>[...u,value]);onChange(redo[0]);setRedo(r=>r.slice(1))}}>Redo</button>
          <button type="button" className={button} onClick={()=>setFind(!find)}>Find / replace</button>
          {(['X', 'Facebook', 'Instagram', 'Embed'] as const).map((platform) => (
            <button
              key={platform}
              type="button"
              className={button}
              onClick={() => {
                remember()
                setLink(false); setBlock(null)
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
      <div className="flex justify-end border-b border-navy-700 p-1"><button type="button" className={button} onClick={()=>setFullscreen(!fullscreen)}>{fullscreen?'Exit fullscreen':'Fullscreen'}</button></div>
      {link && <div className="space-y-2 border-b border-navy-700 p-3">
        <label className="block text-sm">Linked words<input className="w-full rounded border border-navy-700 bg-navy-950 p-2" value={linkText} onChange={e=>setLinkText(e.target.value)}/></label>
        <label className="block text-sm">Destination URL<input className="w-full rounded border border-navy-700 bg-navy-950 p-2" placeholder="/articles/article-slug or https://..." value={linkUrl} onChange={e=>setLinkUrl(e.target.value)}/></label>
        <div className="flex flex-wrap gap-2">{['/articles','/quiz','/games','/calculators','/history'].map(path=><button type="button" key={path} className={button} onClick={()=>setLinkUrl(path)}>{path}</button>)}</div>
        {linkText.trim().length>=3 && suggestions.length>0 && <div className="space-y-1"><p className="text-xs text-ink-400">Matching published articles</p>{suggestions.map(a=><button key={a.slug} type="button" className={button+" block w-full text-left"} onClick={()=>setLinkUrl("/articles/"+a.slug)}>{a.title}</button>)}</div>}
        <button type="button" className={button} onClick={()=>{const url=safeArticleUrl(linkUrl);if(!url||!linkText.trim()){setError('Enter linked words and a valid HTTP(S) or internal URL.');return}const label=linkText.replace(/[\\\[\]]/g,'\\$&');if(replace('['+label+'](<'+url+'>)',selection.current.start,selection.current.end))setLink(false)}}>Insert link</button> <button type="button" className={button} onClick={()=>{setLink(false);setError('')}}>Cancel</button>
      </div>}
      {block && <BlockInsert initialKind={block ?? 'Game'} close={()=>setBlock(null)} insert={marker=>{if(replace('\n\n'+marker+'\n\n',selection.current.start,selection.current.end))setBlock(null)}}/>}
      {find && <div className="flex flex-wrap gap-2 p-3"><input className="rounded border border-navy-700 bg-navy-950 p-2" placeholder="Find text" value={search} onChange={e=>setSearch(e.target.value)}/><input className="rounded border border-navy-700 bg-navy-950 p-2" placeholder="Replace with" value={replacement} onChange={e=>setReplacement(e.target.value)}/><button type="button" className={button} disabled={!search} onClick={()=>{const next=value.split(search).join(replacement);if(next.length<=maxLength)change(next);else setError('Replacement exceeds article length.')}}>Replace all</button></div>}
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
      {name && <input type="hidden" name={name} value={storedValue}/>}
      <textarea
        ref={textarea}
        id={id}
        value={value}
        maxLength={maxLength}
        rows={18}
        onChange={(e) => change(e.target.value)}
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
