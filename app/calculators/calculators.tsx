'use client'

import { useState, type ReactNode } from 'react'
import { ballsFromOvers } from '@/features/tournaments/engine'

// Parse cricket overs (e.g. "12.3") into legal deliveries; null if missing or invalid.
function parseOvers(value: string): number | null {
  try {
    const balls = ballsFromOvers(value.trim())
    return balls > 0 ? balls : null
  } catch {
    return null
  }
}

// Parse a non-negative number; null if blank or invalid.
function parseNumber(value: string): number | null {
  if (value.trim() === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

// Return the value only when it is a usable finite number.
function finite(value: number): number | null {
  return Number.isFinite(value) ? value : null
}

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
}

function Field({ label, value, onChange, hint }: FieldProps) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-ink-100">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-ink-100 focus:border-blue-500 focus:outline-none"
      />
      {hint && <span className="block text-xs text-ink-400">{hint}</span>}
    </label>
  )
}

function Result({ label, value, unit }: { label: string; value: number | null; unit?: string }) {
  return (
    <div className="rounded-lg border border-navy-700 bg-navy-800 p-4">
      <p className="text-sm text-ink-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-blue-400">
        {value === null ? '—' : value.toFixed(2)}
        {value !== null && unit && <span className="ml-1 text-sm font-normal text-ink-400">{unit}</span>}
      </p>
    </div>
  )
}

function CalculatorCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="space-y-5 rounded-xl border border-navy-700 bg-navy-900 p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-sm text-ink-400">{description}</p>
      </div>
      {children}
    </section>
  )
}

function RunRateCard() {
  const [runs, setRuns] = useState('150')
  const [overs, setOvers] = useState('20')
  const [target, setTarget] = useState('181')
  const [quota, setQuota] = useState('20')

  const runsValue = parseNumber(runs)
  const faced = parseOvers(overs)
  const targetValue = parseNumber(target)
  const quotaBalls = parseOvers(quota)

  const runRate = runsValue !== null && faced !== null ? finite((6 * runsValue) / faced) : null
  const ballsLeft = quotaBalls !== null && faced !== null ? quotaBalls - faced : null
  const requiredRate =
    runsValue !== null && targetValue !== null && ballsLeft !== null && ballsLeft > 0
      ? finite((6 * Math.max(0, targetValue - runsValue)) / ballsLeft)
      : null

  return (
    <CalculatorCard
      title="Run rate and required rate"
      description="For a chasing side: current scoring rate and the rate needed to reach the target."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs scored" value={runs} onChange={setRuns} />
        <Field label="Overs faced" value={overs} onChange={setOvers} hint="Cricket notation, e.g. 12.3" />
        <Field label="Target" value={target} onChange={setTarget} />
        <Field label="Chase quota (overs)" value={quota} onChange={setQuota} hint="Usually 20 or 50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Run rate" value={runRate} unit="runs/over" />
        <Result label="Required rate" value={requiredRate} unit="runs/over" />
      </div>
    </CalculatorCard>
  )
}

function NetRunRateCard() {
  const [runs, setRuns] = useState('150')
  const [overs, setOvers] = useState('20')
  const [conceded, setConceded] = useState('140')
  const [bowled, setBowled] = useState('20')

  const runsValue = parseNumber(runs)
  const faced = parseOvers(overs)
  const concededValue = parseNumber(conceded)
  const bowledBalls = parseOvers(bowled)

  const netRunRate =
    runsValue !== null && faced !== null && concededValue !== null && bowledBalls !== null
      ? finite((6 * runsValue) / faced - (6 * concededValue) / bowledBalls)
      : null

  return (
    <CalculatorCard
      title="Net run rate"
      description="Runs scored per over faced minus runs conceded per over bowled, across a tournament."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs scored" value={runs} onChange={setRuns} />
        <Field label="Overs faced" value={overs} onChange={setOvers} hint="For an all-out innings, use the full quota" />
        <Field label="Runs conceded" value={conceded} onChange={setConceded} />
        <Field label="Overs bowled" value={bowled} onChange={setBowled} hint="Use the full quota if all out" />
      </div>
      <Result label="Net run rate" value={netRunRate} />
      <p className="text-xs text-ink-400">
        Enter totals for the whole tournament, not a single match, unless that is how your
        competition calculates it. Rain-affected matches need the competition&apos;s own rules, or
        the DLS calculator for an estimate.
      </p>
    </CalculatorCard>
  )
}

function BattingCard() {
  const [runs, setRuns] = useState('420')
  const [innings, setInnings] = useState('12')
  const [notOuts, setNotOuts] = useState('2')
  const [ballsFaced, setBallsFaced] = useState('300')

  const runsValue = parseNumber(runs)
  const inningsValue = parseNumber(innings)
  const notOutsValue = parseNumber(notOuts)
  const ballsValue = parseNumber(ballsFaced)

  const dismissals =
    inningsValue !== null && notOutsValue !== null ? inningsValue - notOutsValue : null
  const average =
    runsValue !== null && dismissals !== null && dismissals > 0 ? finite(runsValue / dismissals) : null
  const strikeRate =
    runsValue !== null && ballsValue !== null && ballsValue > 0
      ? finite((runsValue * 100) / ballsValue)
      : null

  return (
    <CalculatorCard title="Batting average and strike rate" description="Career or series batting figures.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Total runs" value={runs} onChange={setRuns} />
        <Field label="Innings batted" value={innings} onChange={setInnings} />
        <Field label="Not outs" value={notOuts} onChange={setNotOuts} />
        <Field label="Balls faced" value={ballsFaced} onChange={setBallsFaced} hint="Total deliveries faced" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Batting average" value={average} />
        <Result label="Strike rate" value={strikeRate} />
      </div>
    </CalculatorCard>
  )
}

function BowlingCard() {
  const [conceded, setConceded] = useState('120')
  const [wickets, setWickets] = useState('8')
  const [bowled, setBowled] = useState('40')

  const concededValue = parseNumber(conceded)
  const wicketsValue = parseNumber(wickets)
  const bowledBalls = parseOvers(bowled)

  const average =
    concededValue !== null && wicketsValue !== null && wicketsValue > 0
      ? finite(concededValue / wicketsValue)
      : null
  const economy =
    concededValue !== null && bowledBalls !== null ? finite((6 * concededValue) / bowledBalls) : null

  return (
    <CalculatorCard title="Bowling average and economy" description="Career or series bowling figures.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs conceded" value={conceded} onChange={setConceded} />
        <Field label="Wickets taken" value={wickets} onChange={setWickets} />
        <Field label="Overs bowled" value={bowled} onChange={setBowled} hint="Cricket notation, e.g. 40.2" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Bowling average" value={average} />
        <Result label="Economy" value={economy} unit="runs/over" />
      </div>
    </CalculatorCard>
  )
}

// Each calculator keeps its own inputs, so every card can be used independently.
export default function CricketCalculators() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <RunRateCard />
      <NetRunRateCard />
      <BattingCard />
      <BowlingCard />
    </div>
  )
}
