'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import DlsCalculator from '@/components/dls/dls-calculator'
import Tournament from '@/app/tournaments/tournament'
import { ballsFromOvers } from '@/features/tournaments/engine'

const PANEL_ID = 'calculator-panel'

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

function Field({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
}) {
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
        {value !== null && unit && (
          <span className="ml-1 text-sm font-normal text-ink-400">{unit}</span>
        )}
      </p>
    </div>
  )
}

// ---- Calculator bodies ----

function RunRateCalculator() {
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
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs Scored" value={runs} onChange={setRuns} />
        <Field
          label="Overs Faced"
          value={overs}
          onChange={setOvers}
          hint="Cricket notation, e.g. 12.3"
        />
        <Field label="Target" value={target} onChange={setTarget} />
        <Field
          label="Chase Quota (Overs)"
          value={quota}
          onChange={setQuota}
          hint="Usually 20 or 50"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Run Rate" value={runRate} unit="runs/over" />
        <Result label="Required Rate" value={requiredRate} unit="runs/over" />
      </div>
    </div>
  )
}

function NetRunRateCalculator() {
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
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs Scored" value={runs} onChange={setRuns} />
        <Field
          label="Overs Faced"
          value={overs}
          onChange={setOvers}
          hint="For an all-out innings, use the full quota"
        />
        <Field label="Runs Conceded" value={conceded} onChange={setConceded} />
        <Field
          label="Overs Bowled"
          value={bowled}
          onChange={setBowled}
          hint="Use the full quota if all out"
        />
      </div>
      <Result label="Net Run Rate" value={netRunRate} />
      <p className="text-xs text-ink-400">
        Enter totals for the whole tournament, not a single match, unless that is how your
        competition calculates it. Rain-affected matches need the competition&apos;s own rules, or
        the DLS calculator for an estimate.
      </p>
    </div>
  )
}

function BattingCalculator() {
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
    runsValue !== null && dismissals !== null && dismissals > 0
      ? finite(runsValue / dismissals)
      : null
  const strikeRate =
    runsValue !== null && ballsValue !== null && ballsValue > 0
      ? finite((runsValue * 100) / ballsValue)
      : null

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Total Runs" value={runs} onChange={setRuns} />
        <Field label="Innings Batted" value={innings} onChange={setInnings} />
        <Field label="Not Outs" value={notOuts} onChange={setNotOuts} />
        <Field
          label="Balls Faced"
          value={ballsFaced}
          onChange={setBallsFaced}
          hint="Total deliveries faced"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Batting Average" value={average} />
        <Result label="Strike Rate" value={strikeRate} />
      </div>
    </div>
  )
}

function BowlingCalculator() {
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
    concededValue !== null && bowledBalls !== null
      ? finite((6 * concededValue) / bowledBalls)
      : null

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Runs Conceded" value={conceded} onChange={setConceded} />
        <Field label="Wickets Taken" value={wickets} onChange={setWickets} />
        <Field
          label="Overs Bowled"
          value={bowled}
          onChange={setBowled}
          hint="Cricket notation, e.g. 40.2"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Result label="Bowling Average" value={average} />
        <Result label="Economy" value={economy} unit="runs/over" />
      </div>
    </div>
  )
}

// ---- Full tool panels for the two existing tools ----

function DlsPanel() {
  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-navy-700 bg-navy-800 p-4 text-sm text-ink-400">
        <strong className="text-orange-400">
          Educational estimate — not an official DLS calculation.
        </strong>{' '}
        Uses the ICC-published Duckworth–Lewis 2002 Standard Edition resource table, with ball-level
        linear interpolation. Current professional DLS uses updated methodology, so official results
        may differ.
      </p>
      <DlsCalculator />
      <p className="text-sm text-ink-400">
        Official reference for comparison:{' '}
        <a
          className="text-blue-400 cricket-inline-action"
          href="https://www.icc-cricket.com/about/cricket/rules-and-regulations/duckworth-lewis-stern"
        >
          ICC Duckworth–Lewis–Stern resources
        </a>
        . Enter every interruption that reduces the scheduled quota, including early termination of
        the first innings.
      </p>
    </div>
  )
}

function TournamentPanel() {
  return (
    <div className="space-y-4">
      <Link
        href="/rooms"
        className="block rounded-xl border border-blue-500 p-4 font-semibold text-blue-400 hover:bg-navy-800"
      >
        Host or View a Shared Tournament →
      </Link>
      <Tournament />
    </div>
  )
}

// ---- Tool registry: main tools are shown first and larger ----

type Tool = {
  id: string
  title: string
  description: string
  main: boolean
  render: () => ReactNode
}

const tools: Tool[] = [
  {
    id: 'dls',
    title: 'DLS Calculator',
    description: 'Educational estimate of revised targets for rain-affected matches.',
    main: true,
    render: () => <DlsPanel />,
  },
  {
    id: 'tournament',
    title: 'Tournament manager',
    description: 'Fixtures, scores and points tables, saved on this device.',
    main: true,
    render: () => <TournamentPanel />,
  },
  {
    id: 'run-rate',
    title: 'Run rate and required rate',
    description: 'Scoring rate for a chase and the rate needed to reach the target.',
    main: false,
    render: () => <RunRateCalculator />,
  },
  {
    id: 'net-run-rate',
    title: 'Net run rate',
    description: 'Tournament net run rate from runs scored and conceded per over.',
    main: false,
    render: () => <NetRunRateCalculator />,
  },
  {
    id: 'batting',
    title: 'Batting average and strike rate',
    description: 'Career or series batting figures.',
    main: false,
    render: () => <BattingCalculator />,
  },
  {
    id: 'bowling',
    title: 'Bowling average and economy',
    description: 'Career or series bowling figures.',
    main: false,
    render: () => <BowlingCalculator />,
  },
]

// ---- Layout ----

function ToolButton({
  tool,
  isActive,
  onSelect,
}: {
  tool: Tool
  isActive: boolean
  onSelect: (id: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(tool.id)}
      aria-expanded={isActive}
      aria-controls={isActive ? PANEL_ID : undefined}
      className={`rounded-xl border text-left transition ${tool.main ? 'p-5' : 'px-4 py-3'} ${
        isActive
          ? 'border-orange-500 bg-navy-800'
          : 'border-navy-700 bg-navy-900 hover:border-orange-500'
      }`}
    >
      <span className={`block font-bold text-blue-400 ${tool.main ? 'text-lg' : 'text-sm'}`}>
        {tool.title}
      </span>
      <span className={`mt-1 block text-ink-400 ${tool.main ? 'text-sm' : 'text-xs'}`}>
        {tool.description}
      </span>
    </button>
  )
}

// A group of buttons that share one size; main tools use two columns, the rest four.
function ToolGroup({
  group,
  activeId,
  onSelect,
}: {
  group: Tool[]
  activeId: string | null
  onSelect: (id: string) => void
}) {
  if (group.length === 0) return null
  const isMain = group[0].main
  return (
    <div
      className={isMain ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'}
    >
      {group.map((tool) => (
        <ToolButton key={tool.id} tool={tool} isActive={tool.id === activeId} onSelect={onSelect} />
      ))}
    </div>
  )
}

function ToolPanel({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  return (
    <section
      id={PANEL_ID}
      aria-labelledby="calculator-panel-title"
      className="space-y-5 rounded-xl border border-orange-500/60 bg-navy-900 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 id="calculator-panel-title" className="text-xl font-bold">
            {tool.title}
          </h2>
          <p className="text-sm text-ink-400">{tool.description}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-navy-700 px-3 py-2 text-sm font-semibold hover:bg-navy-800"
        >
          Close
        </button>
      </div>
      {tool.render()}
    </section>
  )
}

// Default view: main tools on top, the rest below. Opening a tool keeps its button
// where it is, shows the full tool directly beneath it, and moves the other buttons below.
export default function CricketCalculators() {
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = tools.find((tool) => tool.id === activeId) ?? null

  function select(id: string) {
    setActiveId((current) => (current === id ? null : id))
  }

  if (active) {
    const others = tools.filter((tool) => tool.id !== active.id)
    return (
      <div className="space-y-6">
        <ToolGroup group={[active]} activeId={active.id} onSelect={select} />
        <ToolPanel tool={active} onClose={() => setActiveId(null)} />
        <div className="space-y-4">
          <h2 className="text-lg font-bold">Other Tools</h2>
          <ToolGroup
            group={others.filter((tool) => tool.main)}
            activeId={active.id}
            onSelect={select}
          />
          <ToolGroup
            group={others.filter((tool) => !tool.main)}
            activeId={active.id}
            onSelect={select}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="main-tools" className="space-y-4">
        <h2 id="main-tools" className="text-xl font-bold">
          Main Tools
        </h2>
        <ToolGroup group={tools.filter((tool) => tool.main)} activeId={null} onSelect={select} />
      </section>
      <section aria-labelledby="more-calculators" className="space-y-4">
        <h2 id="more-calculators" className="text-xl font-bold">
          More Calculators
        </h2>
        <ToolGroup group={tools.filter((tool) => !tool.main)} activeId={null} onSelect={select} />
      </section>
    </div>
  )
}

// Dedicated landing pages share the same calculators and validation rules.
export function SingleCalculator({ id }: { id: string }) {
  const tool = tools.find((item) => item.id === id)
  if (!tool) return null
  return (
    <section className="rounded-xl border border-orange-500/60 bg-navy-900 p-5">
      {tool.render()}
    </section>
  )
}
