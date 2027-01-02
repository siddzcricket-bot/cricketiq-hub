import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'
import { Users, Trophy, ArrowRight } from 'lucide-react'
import Tournament from './tournament'
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-5">
      <header className="arena-hero premium-home-hero rounded-2xl p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tournament Manager</h1>
        <p className="mt-2 text-ink-400">
          Schedule fixtures, record innings and follow the points table.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/rooms?kind=tournament"
          className="premium-quiz-card game-launch group flex items-center gap-4 p-5"
        >
          <span className="premium-module-icon">
            <Trophy size={23} />
          </span>
          <div className="flex-1">
            <h2 className="font-bold">Host a Tournament</h2>
            <p className="mt-1 text-sm text-ink-400">Share fixtures and results with your teams.</p>
          </div>
          <ArrowRight className="game-arrow" size={18} />
        </Link>
        <Link
          href="/rooms?kind=tournament#join"
          className="premium-module game-launch group flex-row items-center gap-4"
        >
          <span className="premium-module-icon premium-module-blue">
            <Users size={23} />
          </span>
          <div className="flex-1">
            <h2 className="font-bold">Follow a Tournament</h2>
            <p className="mt-1 text-sm text-ink-400">Use a room ID to follow the standings.</p>
          </div>
          <ArrowRight className="game-arrow" size={18} />
        </Link>
      </div>
      <Tournament />
    </div>
  )
}

export const metadata = pageMetadata('/tournaments')
