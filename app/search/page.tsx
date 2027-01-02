import { Suspense } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import ArticleCard from '@/components/articles/article-card'
import { publicLinks } from '@/lib/experience'
import { getArticleArchive } from '@/features/articles/queries'
import { parseArchiveParams } from '@/features/articles/filters'

export const metadata = { title: 'Search CricketIQ', robots: { index: false, follow: true } }
async function Results({ searchParams }: {searchParams: Promise<{q?: string}>}) {
  const raw = (await searchParams).q
  const q = typeof raw === 'string' ? raw.trim().slice(0, 100) : ''
  const modules = q ? publicLinks.filter(x => (x.title + ' ' + x.description).toLowerCase().includes(q.toLowerCase())) : publicLinks
  const articles = q ? await getArticleArchive(parseArchiveParams({q})) : null
  return <>
    <form action="/search" className="flex gap-2"><input name="q" defaultValue={q} aria-label="Search CricketIQ" className="auction-field min-w-0 flex-1" maxLength={100} placeholder="Search articles, games or tools"/><button className="auction-primary auction-button"><Search size={17}/> Search</button></form>
    {modules.length > 0 && <section className="space-y-3"><h2 className="text-xl font-bold">Games and Tools</h2><div className="grid gap-3 sm:grid-cols-2">{modules.map(m => <Link key={m.href} href={m.href} className="premium-module"><b>{m.title}</b><p className="text-sm text-ink-400">{m.description}</p></Link>)}</div></section>}
    {articles && <section className="space-y-3"><h2 className="text-xl font-bold">Articles</h2>{articles.articles.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{articles.articles.slice(0, 9).map(a => <ArticleCard article={a} key={a.id}/>)}</div> : <p className="text-ink-400">No articles found for this search.</p>}<div className="flex flex-wrap gap-3"><Link className="auction-button" href={'/articles?q=' + encodeURIComponent(q)}>Open Article Archive</Link><Link className="auction-button" href={'/history?all=1&q=' + encodeURIComponent(q)}>Search Cricket History</Link></div></section>}
    {!modules.length && articles && !articles.articles.length && <p role="status" className="text-ink-400">Try a broader keyword, such as cricket, quiz or IPL.</p>}
  </>
}
export default function Page({searchParams}: {searchParams: Promise<{q?: string}>}) {
  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-6"><h1 className="font-black">Search CricketIQ</h1><Suspense fallback={<div role="status" className="animate-pulse h-28 rounded-xl bg-navy-900">Loading search…</div>}><Results searchParams={searchParams}/></Suspense></div>
}
