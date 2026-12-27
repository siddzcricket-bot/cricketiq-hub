'use client'
import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import Link from 'next/link'
type Feed = { unread:number; items:{id:number; message:string; destination:string; created_at:string; read:boolean}[] }

export default function AdminNotificationBell() {
  const [feed,setFeed]=useState<Feed|null>(null)
  const [open,setOpen]=useState(false)
  const [error,setError]=useState(false)
  const refresh=useCallback(async()=>{
    try {
      const res=await fetch('/api/admin/notifications',{cache:'no-store'})
      if(!res.ok) throw Error()
      setFeed(await res.json());setError(false)
    } catch { setError(true) }
  },[])
  useEffect(()=>{
    // No background polling for ordinary visitors or hidden tabs.
    const tick=()=>{if(document.visibilityState==='visible')void refresh()}
    const timer=window.setTimeout(tick,0)
    const interval=window.setInterval(tick,60000)
    return ()=>{clearTimeout(timer);clearInterval(interval)}
  },[refresh])
  async function markRead(){
    const through=feed?.items[0]?.id
    if(!through)return
    try{
      const res=await fetch('/api/admin/notifications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({through})})
      if(!res.ok)throw Error()
      await refresh()
    }catch{setError(true)}
  }
  return <div className="relative">
    <button type="button" aria-label={'Admin notifications'+(feed?.unread?' ('+feed.unread+' unread)':'')} aria-expanded={open} onClick={()=>{setOpen(!open);if(!open)void refresh()}} className="relative rounded-lg border border-navy-700 p-2 hover:border-blue-500"><Bell size={19}/>{!!feed?.unread&&<span className="absolute -right-1 -top-1 rounded-full bg-orange-500 px-1.5 text-[10px] text-white">{feed.unread>99?'99+':feed.unread}</span>}</button>
    {open&&<section aria-label="Admin notifications" className="fixed right-3 top-16 z-[70] w-[min(23rem,calc(100vw-1.5rem))] rounded-xl border border-navy-700 bg-navy-900 p-4 shadow-xl">
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Notifications</h2><button type="button" onClick={()=>setOpen(false)} className="text-sm text-ink-400">Close</button></div>
      {error?<p role="alert" className="mt-3 text-sm text-ink-400">Notifications are unavailable. Check the editorial database migration.</p>:!feed?<p className="mt-3 text-sm">Loading notifications…</p>:<><button type="button" disabled={!feed.unread} onClick={()=>void markRead()} className="my-2 text-sm text-blue-400 disabled:opacity-50">Mark all as read</button><div className="max-h-80 space-y-2 overflow-auto">{feed.items.length===0?<p className="text-sm text-ink-400">You’re all caught up.</p>:feed.items.map(item=><Link key={item.id} prefetch={false} href={item.destination} onClick={()=>setOpen(false)} className={'block rounded-lg border p-3 text-sm hover:border-blue-500 '+(item.read?'border-navy-700':'border-blue-500/50 bg-navy-800')}><p>{item.message}</p><time className="text-xs text-ink-400">{new Date(item.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</time></Link>)}</div></>}
    </section>}
  </div>
}
