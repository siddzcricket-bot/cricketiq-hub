'use client'

import { useState } from 'react'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import { encodeBlock, parseBlock, games, tableKinds, type EditorialBlock, type GameKey } from '@/features/articles/editorial-blocks'

const field = 'w-full rounded-lg border border-navy-700 bg-navy-950 p-2 text-sm'
export default function BlockInsert({ insert, close, initialKind = 'Game' }: { insert: (value: string) => void; close: () => void; initialKind?: string }) {
  const [kind, setKind] = useState(initialKind)
  const [title, setTitle] = useState('')
  const [data, setData] = useState('')
  const [game, setGame] = useState<GameKey>('quiz')
  const [url, setUrl] = useState('')
  const [credit, setCredit] = useState('')
  const [caption, setCaption] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [media, setMedia] = useState<string[]>([])
  async function library(file?: File) {
    setBusy(true); setError('')
    try {
      const client = createBrowserSupabase()
      const { data: { user } } = await client.auth.getUser()
      if (!user) throw new Error('Sign in to manage images.')
      const bucket = client.storage.from('article-covers')
      if (file) {
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type]
        if (!ext || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPG, PNG or WebP image under 5 MB.')
        const path = user.id + '/' + crypto.randomUUID() + '.' + ext
        const { error } = await bucket.upload(path, file, { contentType: file.type })
        if (error) throw error
        setUrl(bucket.getPublicUrl(path).data.publicUrl)
      } else {
        const { data, error } = await bucket.list(user.id, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } })
        if (error) throw error
        setMedia((data ?? []).filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f.name)).map(f => bucket.getPublicUrl(user.id+'/'+f.name).data.publicUrl))
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to access media. Check storage permissions.') }
    finally { setBusy(false) }
  }
  function add() {
    let block: EditorialBlock
    const rows = data.split('\n').filter(r => r.trim()).map(r => r.split('|').map(c => c.trim()))
    if (kind === 'Game') block = { type: 'game', game }
    else if (kind === 'FAQ') block = { type: 'faq', question: title.trim(), answer: data.trim() }
    else if (kind === 'Image') block = { type: 'image', url: url.trim(), alt: title.trim(), caption, credit }
    else if (kind === 'Performance chart') block = { type: 'chart', title, rows: rows.map(r => [r[0], r[1]?.trim() ? Number(r[1]) : NaN]) }
    else block = { type: 'table', title: title || kind, rows }
    const encoded = encodeBlock(block)
    if (!parseBlock(encoded)) { setError('Check the required fields, URL and row format. Each table row must have the same number of columns.'); return }
    insert(encoded)
  }
  return <div className="space-y-3 border-b border-navy-700 bg-navy-900 p-3">
    <label className="block text-sm font-semibold">Insert content block<select className={field} value={kind} onChange={e=>{setKind(e.target.value);setError('')}}>{['Game', 'Image', 'FAQ', 'Performance chart', ...tableKinds].map(k=><option key={k}>{k}</option>)}</select></label>
    {kind==='Game' ? <label className="block text-sm">Choose a CricketIQ module<select className={field} value={game} onChange={e=>setGame(e.target.value as GameKey)}>{Object.entries(games).map(([key,g])=><option key={key} value={key}>{g.title}</option>)}</select></label> : <>
      <label className="block text-sm">{kind==='Image'?'Image alternative text (required)':kind==='FAQ'?'Question':'Title'}<input className={field} value={title} onChange={e=>setTitle(e.target.value)} maxLength={300}/></label>
      {kind==='Image' ? <>
        <label className="block text-sm">Image URL<input className={field} value={url} onChange={e=>setUrl(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2"><label className="text-sm">Upload image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void library(f)}}/></label><button type="button" disabled={busy} onClick={()=>void library()} className="rounded border border-navy-700 px-3 py-2 text-sm">My media library</button></div>
        {media.length>0 && <div className="grid max-h-60 grid-cols-3 gap-2 overflow-auto">{media.map((src,i)=><button key={src} type="button" aria-label={'Select image '+(i+1)} onClick={()=>setUrl(src)} className="rounded border border-navy-700">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={'Library image '+(i+1)} loading="lazy" className="h-20 w-full object-cover"/></button>)}</div>}
        <label className="block text-sm">Caption<input className={field} value={caption} onChange={e=>setCaption(e.target.value)}/></label><label className="block text-sm">Image credit<input className={field} value={credit} onChange={e=>setCredit(e.target.value)}/></label>
      </> : <label className="block text-sm">{kind==='FAQ'?'Answer':kind==='Performance chart'?'One label | value per line':'One row per line; separate columns with |. First row is the header.'}<textarea rows={5} className={field} value={data} onChange={e=>setData(e.target.value)} placeholder={kind==='FAQ'?'Answer the question':kind==='Performance chart'?'Player A | 45\nPlayer B | 60':'Player | Runs | Average\nPlayer A | 45 | 30'}/></label>}
    </>}
    {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
    <div className="flex gap-2"><button type="button" disabled={busy} onClick={add} className="rounded bg-orange-500 px-3 py-2 text-sm font-semibold text-white">Insert block</button><button type="button" onClick={close} className="rounded border border-navy-700 px-3 py-2 text-sm">Cancel</button></div>
  </div>
}
