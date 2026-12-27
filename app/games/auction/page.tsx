'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Gavel, RotateCcw, Users } from 'lucide-react'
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
      <div className="cricket-hero rounded-2xl p-6 sm:p-9">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-400">
          <Gavel size={19} /> CricketIQ Auction Arena
        </div>
        <h1 className="mt-3 text-4xl font-black sm:text-5xl">Build your winning squad</h1>
        <p className="mt-2 max-w-2xl text-ink-400">
          Host an IPL 2027 mock auction or create a custom local tournament auction with live teams
          and delegated bidding permissions.
        </p>
        <Link href="/rooms" className={primary + ' mt-5'}>
          Host or join multiplayer auction <ArrowRight size={16} />
        </Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Link href="/games/auction/automatic?mode=solo" className={'interactive-card ' + panel}>
          <h2 className="text-xl font-bold">Single player vs bots</h2>
          <p className="mt-2 text-sm text-ink-400">
            Pick a franchise and compete with nine computer-controlled teams.
          </p>
        </Link>
        <Link href="/games/auction/automatic?mode=multi" className={'interactive-card ' + panel}>
          <h2 className="text-xl font-bold">Multiplayer vs bots</h2>
          <p className="mt-2 text-sm text-ink-400">
            Invite friends; the auctioneer and vacant franchises run automatically.
          </p>
        </Link>
        <Link href="/rooms" className={'interactive-card ' + panel}>
          <h2 className="flex gap-2 items-center text-xl font-bold">
            <Users className="text-blue-400" size={20} /> IPL 2027 preset
          </h2>
          <p className="mt-2 text-sm text-ink-400">
            Preloaded players, retained squads, franchise budgets and IPL restrictions.
          </p>
        </Link>
        <Link href="/rooms" className={'interactive-card ' + panel}>
          <h2 className="flex gap-2 items-center text-xl font-bold">
            <Gavel className="text-orange-400" size={20} /> Custom mock auction
          </h2>
          <p className="mt-2 text-sm text-ink-400">
            Configure teams, rupees/lakhs/points, optional overseas rules and your own player list.
          </p>
        </Link>
      </div>
      <section className={panel + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Solo practice</h2>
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
            label="Purse remaining"
            value={'₹' + purse.toFixed(1) + ' Cr'}
            color="text-status-success"
          />
          <Metric label="Players purchased" value={squad.length} />
        </div>
        <select
          aria-label="Practice team"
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
                aria-label="Bid amount in crores"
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
                Win bid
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
        <h3 className="font-bold">Your practice squad</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {squad.map((s, j) => (
            <p className="rounded-lg border border-navy-700 p-2 text-sm" key={j}>
              {s}
            </p>
          ))}
        </div>
        {!squad.length && <p className="text-sm text-ink-400">No purchases yet.</p>}
      </section>
    </div>
  )
}
