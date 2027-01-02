'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Gavel, RotateCcw, Users, Zap, Trophy } from 'lucide-react'
import { Metric, button, primary, field, panel } from '@/components/auction/ui'

const pool = [
  ['Opening batter', 2],
  ['Fast bowler', 2],
  ['Wicketkeeper', 1],
  ['Spin bowler', 1],
  ['All-rounder', 2],
  ['Middle-order batter', 1],
  ['Death bowler', 2],
  ['Finisher', 1],
] as const
// The fictional solo practice stays independent of the multiplayer preset.
export default function Page() {
  const [team, setTeam] = useState('Mumbai')
  const [i, setI] = useState(0)
  const [purse, setPurse] = useState(30)
  const [squad, setSquad] = useState<string[]>([])
  const [bid, setBid] = useState(2)
  const p = pool[i],
    rival = p ? p[1] + ((i % 3) + 1) * 0.5 : 0
  function next() {
    setI(i + 1)
    setBid(pool[i + 1]?.[1] ?? 0)
  }
  function restart() {
    setI(0)
    setPurse(30)
    setSquad([])
    setBid(2)
  }
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-5">
      <header className="arena-hero premium-home-hero rounded-2xl p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Auction Simulator</h1>
        <p className="mt-2 text-ink-400">
          Choose a franchise, manage your purse and build a winning squad.
        </p>
      </header>
      <section className="grid gap-3 sm:grid-cols-2" aria-label="Automatic Auctions">
        {[
          {
            title: 'Single Player',
            icon: Zap,
            mode: 'solo',
            detail: 'Take on nine computer franchises.',
          },
          {
            title: 'Play with Friends',
            icon: Users,
            mode: 'multi',
            detail: 'Invite friends and let bots fill the open seats.',
          },
        ].map(({ title, icon: Icon, mode, detail }) => (
          <Link
            key={mode}
            href={'/games/auction/automatic?mode=' + mode}
            className={
              (mode === 'solo' ? 'premium-quiz-card p-5' : 'premium-module flex-row') +
              ' game-launch group flex items-center gap-4'
            }
          >
            <span className="premium-module-icon">
              <Icon size={23} />
            </span>
            <div className="flex-1">
              <h2 className="text-lg font-bold">{title}</h2>
              <p className="mt-1 text-sm text-ink-400">{detail}</p>
            </div>
            <ArrowRight className="game-arrow" size={18} />
          </Link>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Live Auction Rooms</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link className="premium-module game-launch group" href="/rooms?kind=auction">
            <span className="premium-module-icon premium-module-blue">
              <Gavel size={22} />
            </span>
            <h3 className="mt-3 font-bold">Host an Auction</h3>
            <p className="mt-1 text-sm text-ink-400">
              Choose the IPL 2027 preset or upload your own player list after creating a room.
            </p>
          </Link>
          <Link className="premium-module game-launch group" href="/rooms?kind=auction#join">
            <span className="premium-module-icon">
              <Trophy size={22} />
            </span>
            <h3 className="mt-3 font-bold">Join or Watch</h3>
            <p className="mt-1 text-sm text-ink-400">
              Enter an invitation code or follow a public auction.
            </p>
          </Link>
        </div>
      </section>
      <details className={panel + ' space-y-4 quiz-selector'}>
        <summary className="cursor-pointer font-bold">Solo Practice · 8 Lots</summary>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Solo Practice</h2>
            <p className="text-sm text-ink-400">
              Offline fictional exercise, not official IPL data.
            </p>
          </div>
          <button className={button} onClick={restart}>
            <RotateCcw size={16} /> Restart
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Metric
            label="Purse Remaining"
            value={'₹' + purse.toFixed(1) + ' Cr'}
            color="text-status-success"
          />
          <Metric label="Players Purchased" value={squad.length} />
        </div>
        <select
          aria-label="Practice Team"
          className={field}
          value={team}
          disabled={i > 0}
          onChange={(e) => setTeam(e.target.value)}
        >
          {[
            'Mumbai',
            'Chennai',
            'Kolkata',
            'Bengaluru',
            'Delhi',
            'Punjab',
            'Hyderabad',
            'Rajasthan',
            'Lucknow',
            'Gujarat',
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {p ? (
          <div className="rounded-xl border border-navy-700 bg-navy-950 p-4 space-y-3">
            <h3 className="text-2xl font-bold">{p[0]}</h3>
            <p className="text-sm text-ink-400">
              Base ₹{p[1]} Cr · Rival bid ₹{rival} Cr
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                aria-label="Bid Amount in Crores"
                type="number"
                step=".5"
                min={p[1]}
                max={purse}
                value={bid}
                onChange={(e) => setBid(Number(e.target.value))}
                className={field}
              />
              <button
                disabled={bid <= rival || bid > purse || !Number.isFinite(bid)}
                className={primary}
                onClick={() => {
                  setPurse(purse - bid)
                  setSquad([...squad, p[0] + ' · ₹' + bid + ' Cr'])
                  next()
                }}
              >
                Win Bid
              </button>
              <button className={button} onClick={next}>
                Pass
              </button>
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-emerald-500/10 p-4 font-semibold text-status-success">
            Practice auction complete.
          </p>
        )}
        <h3 className="font-bold">Your Practice Squad</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {squad.map((s, j) => (
            <p className="rounded-lg border border-navy-700 p-2 text-sm" key={j}>
              {s}
            </p>
          ))}
        </div>
        {!squad.length && <p className="text-sm text-ink-400">No purchases yet.</p>}
      </details>
    </div>
  )
}
