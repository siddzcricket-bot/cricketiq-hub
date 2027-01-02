'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Home, Newspaper, Gamepad2, Trophy, UserRound, Search, X, ChevronRight } from 'lucide-react'
import { publicLinks } from '@/lib/experience'

export function GlobalSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  function open() { if (dialog.current && !dialog.current.open) dialog.current.showModal() }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return <>
    <button ref={trigger} type="button" className="cricket-nav-icon-button" aria-label="Search CricketIQ" onClick={open} title="Search CricketIQ"><Search size={20}/></button>
    <dialog ref={dialog} className="site-search-dialog" onClose={() => trigger.current?.focus()} aria-labelledby="search-title">
      <div className="flex items-center justify-between gap-3"><h2 id="search-title" className="text-xl font-bold">Search CricketIQ</h2><button className="auction-button" aria-label="Close search" onClick={() => dialog.current?.close()}><X size={19}/></button></div>
      <form action="/search" className="mt-4 flex gap-2" onSubmit={() => dialog.current?.close()}>
        <input autoFocus name="q" className="auction-field min-w-0 flex-1" placeholder="Articles, games, calculators…" aria-label="Search query" required maxLength={100}/>
        <button className="auction-primary auction-button">Search</button>
      </form>
      <p className="mt-5 text-sm font-semibold text-ink-400">Quick Links</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {publicLinks.map(g => <Link key={g.href} href={g.href} onClick={() => dialog.current?.close()} className="personal-link">{g.title}<ChevronRight size={15}/></Link>)}
      </div>
    </dialog>
  </>
}
const destinations = [
  ['/', 'Home', Home], ['/articles', 'Read', Newspaper], ['/quiz', 'Quiz', Trophy], ['/games', 'Games', Gamepad2], ['/profile', 'Profile', UserRound],
] as const
export function MobileNavigation() {
  const path = usePathname()
  // Keep the app's own native navigation and immersive game/admin screens unobstructed.
  if (/^\/(admin|contributor|rooms|quiz\/play|games\/.+|auth|login|signup|reset-password|forgot-password)(\/|$)/.test(path)) return null
  return <nav className="mobile-site-nav" aria-label="Quick Mobile Navigation">
    {destinations.map(([href, name, Icon]) => <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path === href || path.startsWith(href + '/')) ? 'page' : undefined}><Icon size={20}/><span>{name}</span></Link>)}
  </nav>
}
export function WorkspaceBreadcrumb({ root }: { root: 'admin' | 'contributor' }) {
  const path = usePathname()
  const sections = path.split('/').filter(Boolean).slice(1)
  if (!sections.length) return null
  return <nav aria-label="Workspace Breadcrumb" className="workspace-breadcrumb">
    <Link href={'/' + root}>{root === 'admin' ? 'Admin Dashboard' : 'Contributor Studio'}</Link>
    {sections.map((part, i) => <span key={i} className="inline-flex items-center gap-2"><ChevronRight size={14}/>{i === sections.length - 1 ? <span aria-current="page">{part.replaceAll('-', ' ')}</span> : <span>{part.replaceAll('-', ' ')}</span>}</span>)}
  </nav>
}
