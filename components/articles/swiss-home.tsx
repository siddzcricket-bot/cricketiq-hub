import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Calculator, CalendarDays, Gamepad2, Gavel, History, Target, Trophy, Users } from 'lucide-react'
import { connection } from 'next/server'
import { getPublishedArticles, getTrendingArticles, getCuratedArticle, getActiveCategories, getPopularAuthors } from '@/features/articles/queries'
import { getPublicTournamentOverview } from '@/features/tournaments/public-overview'
import { historyForDate, todayInIndia } from '@/features/history/data'
import { formatDate } from '@/lib/format-date'
import EventCard from '@/components/history/event-card'
import { PersonalHome } from '@/components/personalization/experience'
import type { Article } from '@/types/article'
import HomeStoryGrid from './home-story-grid'
import { ScoreTicker, TournamentSidebar } from './home-scoreboard'

const modes = [
  { title: 'Quiz Arena', href: '/quiz', description: 'Put your cricket knowledge to the test.', icon: Trophy, tone: 'quiz' },
  { title: 'Daily Challenge', href: '/games/daily', description: 'A new round every day.', icon: CalendarDays, tone: 'daily' },
  { title: 'Guess the Cricketer', href: '/games/guess', description: 'Identify players from clues.', icon: Target, tone: 'guess' },
  { title: 'Friendly Challenge', href: '/games/friends', description: 'Challenge your friends in a private room.', icon: Users, tone: 'friends' },
  { title: 'Auction Simulator', href: '/games/auction', description: 'Build your dream squad.', icon: Gavel, tone: 'auction' },
  { title: 'Calculators', href: '/calculators', description: 'NRR, DLS and more.', icon: Calculator, tone: 'tools' },
  { title: 'Tournament Manager', href: '/tournaments', description: 'Fixtures, results and standings.', icon: Trophy, tone: 'tools' },
  { title: 'On This Day', href: '/history', description: 'Explore cricket history.', icon: History, tone: 'history' },
]

async function safe<T>(query: Promise<T>, fallback: T): Promise<T> {
  try { return await query } catch { return fallback }
}

// Only pass fields the public card actually needs; keep analytics out of the client payload.
function story(article: Article): Article {
  const { id, title, slug, summary, category, categorySlug, author, authorId, publishedAt, readMinutes, format, coverImage, breaking, featured } = article
  return { id, title, slug, summary, category, categorySlug, author, authorId, publishedAt, readMinutes, format, coverImage, breaking, featured }
}
function timestamp(date: string) {
  if (!date || !Number.isFinite(Date.parse(date))) return 'Recently published'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(date))
}
export default async function SwissHome() {
  await connection()
  const [latest, trending, curated, categories, events, authors, room] = await Promise.all([
    safe(getPublishedArticles(12), []), safe(getTrendingArticles(6), []), safe(getCuratedArticle(), null),
    safe(getActiveCategories(), []), safe(historyForDate(todayInIndia()), []),
    safe(getPopularAuthors(), []), safe(getPublicTournamentOverview(), null),
  ])
  const lead = curated ?? latest[0] ?? trending[0]
  const articles = [...new Map([...latest, ...trending].map(a => [a.id, story(a)])).values()]
  const headlines = articles.filter(a => a.id !== lead?.id).slice(0, 4)
  return <div className="swiss-home">
    <ScoreTicker room={room}/>
    <div className="swiss-masthead">
      <div><p className="swiss-kicker">The Smarter Side of Cricket</p><h1>Cricket, beyond the score<span>.</span></h1></div>
      <div className="swiss-masthead-actions">
        <Link prefetch={false} href="/quiz" className="swiss-outline"><Gamepad2 size={18}/> Play Quiz Arena</Link>
        <Link prefetch={false} href="/articles" className="swiss-outline">Read Articles <ArrowUpRight size={17}/></Link>
      </div>
    </div>
    <section className="swiss-hero" aria-label="Featured Cricket Stories">
      {lead ? <article className={'swiss-lead ' + (lead.coverImage ? 'has-cover' : 'text-lead')}>
        {lead.coverImage && <Link href={'/articles/' + lead.slug} prefetch={false} className="swiss-lead-photo" aria-label={lead.title}>
          {/* Editorially supplied images only; no fictitious photo for a real story. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.coverImage} alt="" fetchPriority="high" />
        </Link>}
        <div className="swiss-lead-copy">
          <div className="swiss-lead-label"><span className={lead.breaking ? 'swiss-live-tag' : 'swiss-category'}>{lead.breaking ? 'Breaking' : 'Lead Story'}</span><span>{lead.category}</span></div>
          <h2><Link href={'/articles/' + lead.slug} prefetch={false}>{lead.title}</Link></h2>
          <p className="swiss-lead-summary">{lead.summary}</p>
          <div className="swiss-lead-meta"><span>{lead.author} · {formatDate(lead.publishedAt)} · {lead.readMinutes} min read</span><Link href={'/articles/' + lead.slug} prefetch={false} aria-label={'Read ' + lead.title} className="swiss-arrow"><ArrowUpRight size={23}/></Link></div>
        </div>
      </article> : <article className="swiss-lead text-lead"><div className="swiss-lead-copy"><span className="swiss-category">CricketIQ Editorial</span><h2>Discover the stories behind the game.</h2><p className="swiss-lead-summary">Explore cricket articles, analysis and opinion.</p><Link className="swiss-link" href="/articles" prefetch={false}>Browse Articles ↗</Link></div></article>}
      <section className="swiss-headlines">
        <div className="swiss-section-head"><h2>Latest Headlines</h2><Link className="swiss-link" href="/articles" prefetch={false}>View All ↗</Link></div>
        {headlines.length ? headlines.map(a => <Link key={a.id} href={'/articles/' + a.slug} prefetch={false} className="swiss-headline">
          <div><div className="swiss-headline-meta"><span>{a.category}</span><time dateTime={a.publishedAt}>{timestamp(a.publishedAt)}</time></div><h3>{a.title}</h3></div><ArrowUpRight size={17} aria-hidden="true"/>
        </Link>) : <p className="swiss-empty">More published headlines will appear here.</p>}
      </section>
    </section>
    <div className="swiss-news-layout">
      <HomeStoryGrid articles={articles.filter(a => a.id !== lead?.id)} trendingIds={trending.map(a => a.id)} categories={categories}/>
      <TournamentSidebar room={room}/>
    </div>
    <section aria-labelledby="explore-heading">
      <div className="swiss-section-head"><h2 id="explore-heading">Play & Explore</h2><Link href="/games" prefetch={false} className="swiss-link">All Games ↗</Link></div>
      <div className="swiss-bento">{modes.map(({title,href,description,icon:Icon,tone}) => <Link href={href} prefetch={false} key={href} className="swiss-game" data-tone={tone}>
        <Icon size={27} aria-hidden="true"/><h3>{title}</h3><p>{description}</p><span className="swiss-game-arrow"><ArrowRight size={18}/></span>
      </Link>)}</div>
    </section>
    <PersonalHome stories={articles.map(({slug,title,category}) => ({slug,title,category}))} categories={categories}/>
    <section><div className="swiss-section-head"><h2>On This Day in Cricket</h2><Link className="swiss-link" href="/history" prefetch={false}>Explore History ↗</Link></div>
      {events.length ? <div className="grid gap-3 md:grid-cols-2">{events.slice(0,4).map(e => <EventCard key={e.id} event={e}/>)}</div> : <p className="swiss-empty">No published events for today. Browse other dates in Cricket History.</p>}
    </section>
    {authors.length > 0 && <section><div className="swiss-section-head"><h2>Popular Contributors</h2></div><div className="grid gap-3 sm:grid-cols-3">{authors.slice(0,6).map(a => <Link href={'/authors/' + a.user_id} prefetch={false} key={a.user_id} className="premium-module"><strong>{a.name}</strong><p className="line-clamp-2 text-sm text-ink-400">{a.bio}</p><p className="mt-2 text-xs text-ink-400">{a.articles} Articles</p></Link>)}</div></section>}
  </div>
}
