'use client'
import { useState } from 'react'
import { calculate, type Break } from '@/features/dls/engine'

const fieldClass = 'w-full rounded-md border border-navy-700 bg-navy-800 px-3 py-2 text-white'
const panel = 'space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-5'

// Reusable labelled input for calculator values.
function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (s: string) => void
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <input
        className={fieldClass}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

// Edit the ordered list of innings interruptions.
function Interruptions({ items, change }: { items: Break[]; change: (b: Break[]) => void }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Rain interruptions</h3>
      {items.map((item, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-navy-700 p-3">
          <div className="flex justify-between">
            <span>Interruption {i + 1}</span>
            <button
              type="button"
              className="text-orange-400"
              onClick={() => change(items.filter((_, j) => i !== j))}
            >
              Remove
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(['at', 'wickets', 'revised'] as const).map((k, j) => (
              <Field
                key={k}
                label={['Overs bowled', 'Wickets lost', 'New total overs'][j]}
                value={item[k]}
                onChange={(v) => change(items.map((b, n) => (n === i ? { ...b, [k]: v } : b)))}
              />
            ))}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="rounded-md border border-navy-700 px-3 py-2 text-blue-400"
        onClick={() => change([...items, { at: '0', wickets: '0', revised: '' }])}
      >
        + Add interruption
      </button>
    </div>
  )
}

// Collect match inputs and display the educational DLS estimate.
export default function DlsCalculator() {
  const [format, setFormat] = useState('T20')
  const [input, setInput] = useState({
    score: '180',
    start1: '20',
    start2: '20',
    chase: '80',
    played: '10',
    wickets: '2',
    g50: '245',
    minimum: '5',
  })
  const [breaks1, setBreaks1] = useState<Break[]>([])
  const [breaks2, setBreaks2] = useState<Break[]>([])
  const [result, setResult] = useState<ReturnType<typeof calculate> | null>(null)
  const [error, setError] = useState('')
  function clear() {
    setResult(null)
    setError('')
  }
  function field(k: keyof typeof input, label: string) {
    return (
      <Field
        label={label}
        value={input[k]}
        onChange={(v) => {
          setInput((p) => ({ ...p, [k]: v }))
          clear()
        }}
      />
    )
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        try {
          setResult(calculate({ ...input, breaks1, breaks2 }))
          setError('')
        } catch (err) {
          setResult(null)
          setError(err instanceof Error ? err.message : 'Invalid match details.')
        }
      }}
    >
      <div className={panel}>
        <label className="block space-y-1 text-sm">
          Match format
          <select
            className={fieldClass}
            value={format}
            onChange={(e) => {
              const f = e.target.value
              setFormat(f)
              if (f !== 'Custom') {
                const o = f === 'ODI' ? '50' : '20'
                setInput((p) => ({
                  ...p,
                  start1: o,
                  start2: o,
                  minimum: f === 'ODI' ? '20' : '5',
                  played: '0',
                  chase: '0',
                  wickets: '0',
                }))
                setBreaks1([])
                setBreaks2([])
              }
              clear()
            }}
          >
            <option>T20</option>
            <option>ODI</option>
            <option>Custom</option>
          </select>
        </label>
        <p className="text-sm text-ink-400">
          Use cricket notation: 12.3 means 12 overs and 3 legal balls. Revised overs are the new
          total innings quota, not overs remaining.
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="text-xl font-bold">First innings</h2>
          {field('score', 'Final runs scored')}
          {field('start1', 'Starting overs allocation')}
          <Interruptions
            items={breaks1}
            change={(b) => {
              setBreaks1(b)
              clear()
            }}
          />
        </section>
        <section className={panel}>
          <h2 className="text-xl font-bold">Second innings</h2>
          {field('start2', 'Starting overs allocation')}
          {field('chase', 'Current runs')}
          {field('played', 'Overs completed')}
          {field('wickets', 'Wickets lost')}
          <Interruptions
            items={breaks2}
            change={(b) => {
              setBreaks2(b)
              clear()
            }}
          />
        </section>
      </div>
      <details className={panel}>
        <summary className="cursor-pointer font-semibold">Advanced settings</summary>
        {field('g50', 'G50 reference score (Standard Edition)')}
        {field('minimum', 'Minimum chase overs for a result')}
        <p className="text-sm text-ink-400">
          Defaults: G50 245; T20 minimum 5 overs; ODI minimum 20. Adjust for competition rules.
          Minimum overs may not apply if a chase is completed.
        </p>
      </details>
      <button
        type="submit"
        className="rounded-md bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-400"
      >
        Calculate revised target
      </button>
      {error && (
        <p role="alert" className="text-orange-400">
          {error}
        </p>
      )}
      {result && (
        <section aria-live="polite" className={panel}>
          <h2 className="text-xl font-bold">Match calculation</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Revised target', result.target],
              ['Current par score', result.currentPar],
              ['Runs needed', result.needed],
              ['Required run rate', result.rate === null ? '—' : result.rate.toFixed(2)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-navy-800 p-4">
                <p className="text-sm text-ink-400">{label}</p>
                <p className="mt-1 text-3xl font-bold text-blue-400">{value}</p>
              </div>
            ))}
          </div>
          <p>
            {result.margin === 0
              ? 'Level with par'
              : Math.abs(result.margin) +
                ' runs ' +
                (result.margin > 0 ? 'ahead of' : 'behind') +
                ' par'}{' '}
            · {result.remaining} legal balls remaining
          </p>
          <p className="text-sm text-ink-400">
            First innings resources: {result.r1.toFixed(2)}% · Second innings resources:{' '}
            {result.r2.toFixed(2)}%
          </p>
          <p className="text-sm text-ink-400">
            {result.eligible
              ? 'Configured minimum/result condition met.'
              : 'Minimum overs not yet met; a rain abandonment may be a no-result.'}
          </p>
        </section>
      )}
    </form>
  )
}
