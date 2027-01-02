import Link from 'next/link'
import { CalendarDays, Trophy, ArrowUpRight } from 'lucide-react'
import type { TournamentOverview } from '@/features/tournaments/public-overview'

function roomHref(room: TournamentOverview) { return '/rooms?kind=tournament&room=' + encodeURIComponent(room.id) }

export function ScoreTicker({ room }: { room: TournamentOverview | null }) {
  return <div className="swiss-ticker" aria-label="Community tournament score updates">
    <span className="swiss-ticker-title"><span className="swiss-status-dot" aria-hidden="true" /> SCOREBOARD</span>
    <div className="swiss-ticker-scroll" tabIndex={0}>
      {room?.results.length ? room.results.map((m, i) => (
        <Link href={roomHref(room)} prefetch={false} key={i} className="swiss-ticker-match">
          <span className="swiss-status">{m.status === 'no-result' ? 'NO RESULT' : 'RESULT'}</span>
          <span>{m.home} <b>{m.homeRuns ?? '–'}</b></span><span className="text-ink-400">v</span><span>{m.away} <b>{m.awayRuns ?? '–'}</b></span>
        </Link>
      )) : room?.fixtures.length ? room.fixtures.map(m => (
        <Link href={roomHref(room)} prefetch={false} key={m.id} className="swiss-ticker-match"><span className="swiss-status">SCHEDULED</span> {m.home} v {m.away}</Link>
      )) : <span className="swiss-ticker-match text-ink-400">No public tournament scores available</span>}
    </div>
    <Link href="/tournaments" prefetch={false} className="swiss-ticker-all">Tournaments <ArrowUpRight size={14}/></Link>
  </div>
}

export function TournamentSidebar({ room }: { room: TournamentOverview | null }) {
  return <aside aria-label="Community Cricket" className="swiss-score-sidebar">
    <section className="swiss-side-panel">
      <div className="swiss-side-heading"><Trophy size={18}/><h2>Standings</h2></div>
      {room ? <>
        <Link className="swiss-room-name" prefetch={false} href={roomHref(room)}>{room.name}</Link>
        <table className="swiss-standings">
          <thead><tr><th scope="col">Team</th><th scope="col">P</th><th scope="col">Pts</th><th scope="col">NRR</th></tr></thead>
          <tbody>{room.table.map((row,i) => <tr key={row.team}><th scope="row"><span className="swiss-rank">{i+1}</span>{row.team}</th><td>{row.played}</td><td><b>{row.points}</b></td><td>{row.nrr.toFixed(2)}</td></tr>)}</tbody>
        </table>
        <Link href={roomHref(room)} className="swiss-link" prefetch={false}>Full Points Table ↗</Link>
      </> : <><p className="text-sm text-ink-400">No public tournament standings yet.</p><Link href="/tournaments" prefetch={false} className="swiss-link">Explore Tournament Manager ↗</Link></>}
    </section>
    <section className="swiss-side-panel">
      <div className="swiss-side-heading"><CalendarDays size={18}/><h2>Upcoming Fixtures</h2></div>
      {room?.fixtures.length ? room.fixtures.map(m => <div className="swiss-fixture" key={m.id}>
        <strong>{m.home} <span className="text-ink-400">vs</span> {m.away}</strong>
        <p>{m.date ? m.date.replace('T',' ').slice(0,16) : 'Date to be announced'}{m.venue ? ' · ' + m.venue : ''}</p>
      </div>) : <p className="text-sm text-ink-400">No scheduled public fixtures available.</p>}
      <Link href={room ? roomHref(room) : '/rooms?kind=tournament#join'} prefetch={false} className="swiss-link">Follow a Tournament ↗</Link>
    </section>
    <section className="swiss-side-panel swiss-app-panel">
      <h2>CricketIQ Quiz</h2>
      <p className="text-sm text-ink-400">Take your cricket knowledge on the go.</p>
      <Link href="/download" className="swiss-outline" prefetch={false}>Get the App ↗</Link>
    </section>
  </aside>
}
