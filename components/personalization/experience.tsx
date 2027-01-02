'use client'

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, BookOpen, Clock, Gamepad2, Target, Trophy } from 'lucide-react'
import { gameLinks, getExperience, readExperience, subscribeExperience, teams, updateExperience, type Reading } from '@/lib/experience'

function useExperience() {
  const raw = useSyncExternalStore(subscribeExperience, readExperience, () => '')
  return useMemo(() => getExperience(raw), [raw])
}
const avatars = [['initials', 'Initials'], ['ball', 'Cricket ball'], ['trophy', 'Trophy'], ['target', 'Target']] as const

export function ExperienceSettings({ name }: { name?: string }) {
  const data = useExperience()
  const set = (changes: Partial<typeof data>) => updateExperience(old => ({ ...old, ...changes }))
  return <section className="premium-module gap-4" aria-labelledby="personalization-title">
    <div className="flex items-center gap-4">
      <span className="experience-avatar" aria-hidden="true">
        {data.avatar === 'ball' ? <span className="cricket-brand-ball h-10 w-10 rounded-full" /> : data.avatar === 'trophy' ? <Trophy size={30}/> : data.avatar === 'target' ? <Target size={30}/> : (name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'CQ')}
      </span>
      <div><h2 id="personalization-title" className="text-xl font-bold">Your CricketIQ</h2><p className="text-sm text-ink-400">Personalise this browser.</p></div>
    </div>
    <label className="grid gap-2 text-sm font-semibold">Favourite Team
      <select className="auction-field" value={data.team} onChange={e => set({ team: e.target.value })}>{teams.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
    </label>
    <fieldset><legend className="mb-2 text-sm font-semibold">Profile Avatar</legend><div className="flex flex-wrap gap-2">
      {avatars.map(([id, label]) => <button key={id} type="button" className="quiz-length rounded-xl border px-3 py-2 text-sm" aria-pressed={data.avatar === id} onClick={() => set({ avatar: id })}>{label}</button>)}
    </div></fieldset>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.historyEnabled} onChange={e => { if (!e.target.checked) { try { localStorage.removeItem('cricketiq-recent-searches-v1') } catch { /* optional storage */ } } set({historyEnabled: e.target.checked, ...(!e.target.checked && {recent: [], reading: []})}) }}/> Remember recently opened games, reading progress and searches on this device</label>
    <button type="button" className="auction-button self-start" onClick={() => { try { localStorage.removeItem('cricketiq-recent-searches-v1') } catch { /* optional storage */ } set({ recent: [], reading: [] }) }}>Clear Local Activity</button>
  </section>
}
export function GameHistoryTracker() {
  const path = usePathname()
  useEffect(() => {
    const game = [...gameLinks].reverse().find(g => path === g.href || path.startsWith(g.href + '/'))
    if (game && getExperience(readExperience()).historyEnabled) updateExperience(old => ({ ...old, recent: [game.href, ...old.recent.filter(x => x !== game.href)].slice(0, 4) }))
  }, [path])
  return null
}
export function ReaderTracker({ slug, title }: { slug: string; title: string }) {
  const marker = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const article = marker.current?.closest('article')
    if (!article) return
    const memory = getExperience(readExperience())
    if (!memory.historyEnabled) return
    const previous = memory.reading.find(x => x.slug === slug)
    if (location.hash === '#continue-reading' && previous) {
      const top = article.getBoundingClientRect().top + scrollY
      requestAnimationFrame(() => window.scrollTo({ top: Math.max(0, top + (article.scrollHeight - innerHeight) * previous.percent / 100), behavior: 'instant' }))
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    function remember() {
      if (!article || !getExperience(readExperience()).historyEnabled) return
      const distance = Math.max(1, article.scrollHeight - innerHeight)
      const percent = Math.round(Math.min(100, Math.max(0, -article.getBoundingClientRect().top / distance * 100)))
      updateExperience(old => ({ ...old, reading: [{ slug, title, percent }, ...old.reading.filter(x => x.slug !== slug)].slice(0, 4) }))
    }
    function scroll() { clearTimeout(timer); timer = setTimeout(remember, 350) }
    if (!previous) remember()
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('pagehide', remember)
    return () => { clearTimeout(timer); window.removeEventListener('scroll', scroll); window.removeEventListener('pagehide', remember) }
  }, [slug, title])
  return <span ref={marker} id="continue-reading" aria-hidden="true" />
}
type PublicStory = { slug: string; title: string; category: string }
export function PersonalHome({ stories, categories }: { stories: PublicStory[]; categories: {slug: string; name: string}[] }) {
  const data = useExperience()
  const recent = data.recent.flatMap(href => gameLinks.filter(g => g.href === href))
  const category = categories.find(c => c.slug === data.category)
  const recommended = category ? stories.filter(a => a.category === category.name).slice(0, 3) : []
  const reading = data.reading.filter(a => a.percent < 95)
  const link = (a: Reading) => '/articles/' + a.slug + '#continue-reading'
  return <section className="personal-home space-y-4" aria-labelledby="personal-heading">
    <div className="premium-section-heading"><h2 id="personal-heading">Your CricketIQ</h2><Link href="/profile" className="premium-text-link">Preferences <ArrowRight size={15}/></Link></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="premium-module gap-3"><h3 className="flex items-center gap-2 font-bold"><Gamepad2 size={19}/> Recently Opened Games</h3>
        {recent.length ? recent.map(g => <Link key={g.href} className="personal-link" href={g.href}>{g.title}<ArrowRight size={15}/></Link>) : <Link className="personal-link" href="/games">Explore Cricket Games <ArrowRight size={15}/></Link>}
      </div>
      <div className="premium-module gap-3"><h3 className="flex items-center gap-2 font-bold"><BookOpen size={19}/> Continue Reading</h3>
        {reading.length ? reading.map(a => <Link key={a.slug} href={link(a)} className="personal-link flex-col items-start"><span>{a.title}</span><progress aria-label="Reading progress" max={100} value={Math.max(0, Math.min(100, a.percent))} className="w-full"/><span className="text-xs text-ink-400">{a.percent}% read</span></Link>) : <Link className="personal-link" href="/articles">Discover Articles <ArrowRight size={15}/></Link>}
      </div>
      <div className="premium-module gap-3 sm:col-span-2"><h3 className="flex items-center gap-2 font-bold"><Clock size={19}/> Recommended Reading</h3>
        <label className="flex flex-wrap items-center gap-3 text-sm">Favourite Article Category
          <select value={data.category} onChange={e => updateExperience(old => ({...old, category: e.target.value}))} className="auction-field"><option value="">All Categories</option>{categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
        </label>
        {recommended.map(a => <Link className="personal-link" key={a.slug} href={'/articles/' + a.slug}>{a.title}<ArrowRight size={15}/></Link>)}
        <Link className="personal-link" href={category ? '/articles/category/' + category.slug : '/articles'}>{category ? 'Explore ' + category.name : 'Explore All Categories'}<ArrowRight size={15}/></Link>
      </div>
    </div>
  </section>
}
