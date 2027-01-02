'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Home, Newspaper, Gamepad2, Trophy, UserRound, Search, X, ChevronRight } from 'lucide-react'
import { publicLinks, getExperience, readExperience } from '@/lib/experience'

export function GlobalSearch() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState<string[]>([])
  const searchKey = 'cricketiq-recent-searches-v1'

  function open() {
    if (dialog.current?.open) return
    setQuery('')
    try {
      const saved = JSON.parse(localStorage.getItem(searchKey) || '[]')
      setRecent(getExperience(readExperience()).historyEnabled && Array.isArray(saved)
        ? saved.filter((v: unknown): v is string => typeof v === 'string').slice(0, 5) : [])
    } catch { setRecent([]) }
    dialog.current?.showModal()
    input.current?.focus()
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        trigger.current?.click()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  function saveSearch() {
    const term = query.trim()
    if (!term || !getExperience(readExperience()).historyEnabled) return
    try { localStorage.setItem(searchKey, JSON.stringify([term, ...recent.filter(x => x !== term)].slice(0, 5))) } catch { /* optional storage */ }
  }
  function clearSearches() {
    try { localStorage.removeItem(searchKey) } catch { /* optional storage */ }
    setRecent([])
  }
  const normalized = query.trim().toLowerCase()
  const matches = normalized
    ? publicLinks.filter(g => normalized.split(/\s+/).every(word => (g.title + ' ' + g.description).toLowerCase().includes(word)))
    : publicLinks.slice(0, 6)

  return <>
    <button ref={trigger} type="button" className="swiss-search-trigger" aria-label="Search CricketIQ" aria-haspopup="dialog" onClick={open} title="Search CricketIQ (Ctrl or Cmd + K)">
      <Search size={18} aria-hidden="true"/><span>Search CricketIQ</span><kbd>Ctrl K</kbd>
    </button>
    <dialog ref={dialog} className="site-search-dialog swiss-search-dialog" onClose={() => trigger.current?.focus()} aria-labelledby="search-title">
      <div className="swiss-search-heading"><h2 id="search-title">Search CricketIQ</h2><button type="button" className="cricket-nav-icon-button" aria-label="Close search" onClick={() => dialog.current?.close()}><X size={19}/></button></div>
      <form action="/search" className="swiss-search-form" onSubmit={e => { if (!query.trim()) { e.preventDefault(); return } saveSearch(); dialog.current?.close() }}>
        <Search size={20} aria-hidden="true"/><input ref={input} name="q" value={query} onChange={e => setQuery(e.target.value)} placeholder="Articles, games and cricket tools" aria-label="Search query" required maxLength={100}/>
        <button type="submit" className="swiss-outline">Search</button>
      </form>
      {!normalized && recent.length > 0 && <section className="swiss-search-section"><div className="swiss-search-heading"><h3>Recent Searches</h3><button type="button" onClick={clearSearches} className="swiss-link">Clear</button></div><div className="swiss-recent-searches">{recent.map(term => <button type="button" key={term} onClick={() => { setQuery(term); input.current?.focus() }}>{term}</button>)}</div></section>}
      <section className="swiss-search-section"><h3>{normalized ? 'Matching Sections' : 'Quick Links'}</h3>
        <div className="swiss-search-results">{matches.map(g => <Link prefetch={false} key={g.href} href={g.href} onClick={() => dialog.current?.close()}><div><strong>{g.title}</strong><small>{g.description}</small></div><ChevronRight size={17}/></Link>)}</div>
        {normalized && !matches.length && <p className="text-sm text-ink-400">Press Search to find matching articles.</p>}
      </section>
      <p className="swiss-search-hint">Search published articles by title, summary or author.</p>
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
