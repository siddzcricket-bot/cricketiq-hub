'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { MessageCircle, ShieldCheck } from 'lucide-react'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import { button, field, panel, primary } from './ui'

type Restriction = 'mute' | 'block' | null
type ChatState = {
  messages: { id: number; name: string; me: boolean; body: string; created_at: string }[]
  restriction: Restriction
  expiresAt: string | null
  canModerate: boolean
  members: { id: string; name: string; restriction: Restriction; expiresAt: string | null }[]
}
const reactions = ['👏', '🔥', '🏏', 'Well Bid!', 'Great Pick!']
const durations = [[5, '5 Minutes'], [15, '15 Minutes'], [60, '1 Hour'], [1440, '24 Hours'], [0, 'Until Restored']] as const
const errorText = (e: unknown) => e instanceof Error ? e.message : 'Chat is temporarily unavailable.'

export default function AuctionRoomChat({ scope, roomId }: { scope: 'manual' | 'automatic'; roomId: string }) {
  const [client] = useState(createBrowserSupabase)
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<ChatState | null>(null)
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState('')
  const [duration, setDuration] = useState(15)
  const [moderation, setModeration] = useState(false)
  const reading = useRef(false)
  const writing = useRef(false)
  const end = useRef<HTMLDivElement>(null)
  const rpc = useCallback(async (name: string, params: Record<string, unknown> = {}) => {
    const { data, error } = await client.rpc(name, { p_scope: scope, p_id: roomId, ...params })
    if (error) throw new Error(error.message)
    return data
  }, [client, scope, roomId])
  const refresh = useCallback(async () => {
    if (reading.current) return
    reading.current = true
    try {
      setState(await rpc('auction_chat_read') as ChatState)
    } catch (e) {
      // Discard previously visible messages if room membership is revoked.
      setState(null)
      setError(errorText(e))
    } finally { reading.current = false }
  }, [rpc])
  useEffect(() => {
    if (!open) return
    void refresh()
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, 2500)
    return () => clearInterval(timer)
  }, [open, refresh])
  useEffect(() => {
    // Scroll only the message panel, not the auction page itself.
    const container = end.current?.parentElement
    if (container) container.scrollTop = container.scrollHeight
  }, [state?.messages.at(-1)?.id, open])
  async function run(task: () => Promise<unknown>) {
    if (writing.current) return
    writing.current = true; setBusy(true); setError('')
    try { await task(); await refresh() }
    catch (e) { setError(errorText(e)); await refresh() }
    finally { writing.current = false; setBusy(false) }
  }
  function send(message: string, clear = false) {
    if (!message.trim()) return
    void run(async () => {
      await rpc('auction_chat_send', { p_body: message.trim() })
      if (clear) setBody('')
    })
  }
  const member = state?.members.find(m => m.id === target)
  return <section className={panel + ' space-y-3'}>
    <button type="button" className="flex w-full items-center gap-2 text-left font-bold" aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <MessageCircle size={20} className="text-blue-400" /> Auction Chat <span className="ml-auto">{open ? '−' : '+'}</span>
    </button>
    {open && <>
      {error && <p role="alert" className="text-sm text-status-error">{error}</p>}
      {!state && !error && <p className="text-sm text-ink-400">Connecting to chat…</p>}
      {state?.restriction && <p role="status" className="text-sm text-status-warning">
        {state.restriction === 'block' ? 'You are blocked from viewing or sending chat messages.' : 'You can read chat, but sending is muted.'} {state.expiresAt ? 'Until ' + new Date(state.expiresAt).toLocaleString() : 'Until a moderator restores access.'}
      </p>}
      {state && state.restriction !== 'block' && <div className="max-h-64 min-h-24 space-y-2 overflow-y-auto rounded-xl border border-navy-700 p-3" role="log" aria-label="Auction Messages">
        {!state.messages.length && <p className="text-sm text-ink-400">Start the conversation.</p>}
        {state.messages.map(m => <div key={m.id} className={'rounded-lg bg-navy-800 p-2 ' + (m.me ? 'text-right' : '')}>
          <p className="text-xs font-bold text-blue-400">{m.me ? 'You' : m.name}</p><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
        </div>)}
        <div ref={end} />
      </div>}
      {state && !state.restriction && <>
        <div className="flex flex-wrap gap-2">{reactions.map(r => <button className={button} disabled={busy} key={r} onClick={() => send(r)}>{r}</button>)}</div>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); send(body, true) }}>
          <input className={field + ' min-w-0 flex-1'} aria-label="Auction Chat Message" value={body} maxLength={250} onChange={e => setBody(e.target.value)} placeholder="Write a message" />
          <button className={primary} disabled={busy || !body.trim()}>Send</button>
        </form>
      </>}
      {state?.canModerate && <div className="border-t border-navy-700 pt-3">
        <button type="button" className={button} aria-expanded={moderation} onClick={() => setModeration(v => !v)}><ShieldCheck size={16} /> Chat Moderation</button>
        {moderation && <div className="mt-3 space-y-3">
          <label className="block text-sm font-semibold">Participant<select className={field + ' mt-1 w-full'} value={target} onChange={e => setTarget(e.target.value)}>
            <option value="">Select Participant</option>{state.members.map(m => <option key={m.id} value={m.id}>{m.name}{m.restriction ? ' (' + m.restriction + ')' : ''}</option>)}
          </select></label>
          {member?.restriction && <p className="text-sm">Current Restriction: {member.restriction === 'mute' ? 'Muted' : 'Blocked'} · {member.expiresAt ? new Date(member.expiresAt).toLocaleString() : 'Until Restored'}</p>}
          <label className="block text-sm font-semibold">Duration<select className={field + ' mt-1 w-full'} value={duration} onChange={e => setDuration(Number(e.target.value))}>{durations.map(([n,label]) => <option key={n} value={n}>{label}</option>)}</select></label>
          <div className="flex flex-wrap gap-2">{(['mute','block','restore'] as const).map(action => <button key={action} type="button" className={button} disabled={busy || !member || (action === 'restore' && !member.restriction)} onClick={() => void run(() => rpc('auction_chat_moderate', { p_target: target, p_action: action, p_minutes: action === 'restore' || !duration ? null : duration }))}>{action === 'mute' ? 'Mute' : action === 'block' ? 'Block from Chat' : 'Restore Access'}</button>)}</div>
          <p className="text-xs text-ink-400">Chat restrictions do not affect bidding or team access.</p>
        </div>}
      </div>}
    </>}
  </section>
}
