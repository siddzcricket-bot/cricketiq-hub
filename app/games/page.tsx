import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'
import { Trophy, CalendarDays, Target, Users, Gavel, ArrowRight } from 'lucide-react'
import { gameLinks } from '@/lib/experience'

const icons = [Trophy, CalendarDays, Target, Users, Gavel]
const modes = ['Solo · Multiple categories', 'Daily · Solo', 'Solo · Clues', 'Multiplayer · Private room', 'Solo or Multiplayer']

export default function Page() {
  return <div className="mx-auto max-w-6xl space-y-6 p-5">
    <header className="arena-hero premium-home-hero rounded-2xl p-5 sm:p-6">
      <h1 className="text-3xl font-black sm:text-4xl">Cricket Games</h1>
      <p className="mt-2 text-ink-400">Pick a challenge and get into the game.</p>
    </header>
    <div className="game-selection-grid">
      {gameLinks.map((g,i) => {
        const Icon = icons[i]
        return <Link key={g.href} href={g.href} className="premium-module game-selection-card game-launch group" data-mode={i}>
          <span className="premium-module-icon"><Icon size={28}/></span>
          <span className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-400">{modes[i]}</span>
          <h2 className="mt-2 text-xl font-black">{g.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-400">{g.description}</p>
          <span className="mt-auto flex items-center gap-2 pt-5 font-bold text-blue-400">Play Now <ArrowRight className="game-arrow" size={17}/></span>
        </Link>
      })}
    </div>
  </div>
}
export const metadata = pageMetadata('/games')
