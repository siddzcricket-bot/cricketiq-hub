'use client'

import { useMemo, useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import {
  type AuctionConfig,
  type Player,
  type RoomAction,
  type Team,
  type Template,
  type OverseasMode,
  type Unit,
  PLAYER_ROLES,
  parsePlayerImport,
  validateConfig,
  formatMoney,
  unitLabel,
  downloadCsv,
} from '@/features/rooms/auction'
import { deleteAuctionTemplate, listAuctionTemplates } from '@/features/rooms/actions'
import { button, primary, field, panel, danger, ConfirmAction, Notice, Metric } from './ui'

const defaults: AuctionConfig = {
  mode: 'custom',
  unit: 'rupees',
  duration: 120,
  maxSquad: 15,
  minSquad: 0,
  maxOverseas: 0,
  overseasMode: 'disabled',
  homeCountry: 'India',
  reservePerSlot: 0,
  incrementMode: 'fixed',
  increment: 500,
  resetTimer: true,
  recallEnabled: true,
  teams: {},
  players: [],
}
type TeamDraft = Team & { name: string }
const initialTeams: TeamDraft[] = [
  { name: 'Team A', purse: 100000, color: '#2563eb', retained: [] },
  { name: 'Team B', purse: 100000, color: '#ea580c', retained: [] },
]
const label = 'block text-sm font-medium text-ink-400'
const grid = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'

export default function AuctionSetup({
  act,
  busy,
  fail,
  initial,
  onCancel,
}: {
  act: RoomAction
  busy: boolean
  fail: (s: string) => void
  initial?: AuctionConfig
  onCancel?: () => void
}) {
  const [mode, setMode] = useState<'ipl2027' | 'custom' | ''>(initial?.mode ?? '')
  const [step, setStep] = useState(initial ? 1 : 0)
  const [rules, setRules] = useState(initial ? { ...defaults, ...initial } : defaults)
  const [teams, setTeams] = useState<TeamDraft[]>(
    initial ? Object.entries(initial.teams).map(([name, v]) => ({ name, ...v })) : initialTeams,
  )
  const [players, setPlayers] = useState<Player[]>(initial?.players ?? [])
  const [retained, setRetained] = useState<Record<string, Player[]>>({})
  const [errors, setErrors] = useState<string[]>([])
  const [manualError, setManualError] = useState('')
  const [fileName, setFileName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [previewPage, setPreviewPage] = useState(1)
  const [templates, setTemplates] = useState<Template[]>([])
  const [templateId, setTemplateId] = useState('')
  const [manual, setManual] = useState({
    name: '',
    role: 'BATTER',
    base: 5000,
    set: 'General',
    country: '',
    overseas: false,
    retainedTeam: '',
    price: 0,
  })
  const [bulkFrom, setBulkFrom] = useState('')
  const [bulkSet, setBulkSet] = useState('')
  const [bulkPrice, setBulkPrice] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    listAuctionTemplates()
      .then((t) => {
        if (active) setTemplates(t)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const steps =
    mode === 'ipl2027'
      ? ['Mode', 'Rules', 'Review']
      : ['Mode', 'Rules', 'Teams', 'Players', 'Review']
  const current = steps[step]
  const setRule = <K extends keyof AuctionConfig>(key: K, value: AuctionConfig[K]) =>
    setRules((old) => ({ ...old, [key]: value }))
  const config = useMemo<AuctionConfig>(
    () => ({
      ...rules,
      mode: mode || 'custom',
      maxOverseas: rules.overseasMode === 'limited' ? rules.maxOverseas : 0,
      teams: Object.fromEntries(
        teams.map((t) => [
          t.name.trim(),
          {
            purse: t.purse,
            color: t.color,
            logo_url: t.logo_url,
            retained: [...(t.retained ?? []), ...(retained[t.name.trim()] ?? [])],
          },
        ]),
      ),
      players,
    }),
    [rules, mode, teams, players, retained],
  )
  const updateTeam = (i: number, patch: Partial<TeamDraft>) =>
    setTeams((old) => old.map((t, k) => (k === i ? { ...t, ...patch } : t)))
  function loadTemplate(t: Template) {
    setMode(t.config.mode)
    setRules({ ...defaults, ...t.config })
    setTeams(Object.entries(t.config.teams).map(([name, v]) => ({ name, ...v })))
    setPlayers(t.config.players)
    setRetained({})
    setErrors([])
    setFileName('Saved configuration')
    setStep(1)
  }
  async function loadFile(f: File) {
    try {
      if (!f.name.toLowerCase().endsWith('.csv')) throw Error('Save the spreadsheet as CSV UTF-8')
      if (f.size > 2_000_000) throw Error('File exceeds 2 MB')
      const result = parsePlayerImport(
        new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()),
        rules.overseasMode,
        rules.homeCountry,
        rules.unit,
      )
      setPlayers(result.players)
      setRetained(result.retained)
      setErrors(result.errors)
      setFileName(f.name)
      setPreviewPage(1)
      fail('')
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)])
      setPlayers([])
      setRetained({})
      setFileName(f.name)
    }
  }
  // Keep manual input errors separate from the CSV issue list so adding a
  // player never silently approves previously rejected import rows.
  function addManual() {
    if (
      !manual.name.trim() ||
      !Number.isSafeInteger(manual.base) ||
      manual.base < 1 ||
      !manual.set.trim()
    ) {
      setManualError('Enter a valid player name, base price and set')
      return
    }
    const name = manual.name.trim()
    if (
      [
        ...players,
        ...Object.values(retained).flat(),
        ...teams.flatMap((t) => t.retained ?? []),
      ].some((p) => p.name.toLowerCase() === name.toLowerCase())
    ) {
      setManualError('Player name already exists')
      return
    }
    if (rules.overseasMode === 'local' && manual.overseas) {
      setManualError('Local-only mode cannot contain overseas players')
      return
    }
    const p: Player = {
      name,
      role: manual.role,
      base: manual.base,
      set: manual.set.trim(),
      country: manual.country.trim(),
      ...(rules.overseasMode !== 'disabled' ? { overseas: manual.overseas } : {}),
    }
    if (manual.retainedTeam) {
      if (!Number.isSafeInteger(manual.price) || manual.price < 0) {
        setManualError('Invalid retained price')
        return
      }
      setRetained((old) => ({
        ...old,
        [manual.retainedTeam]: [...(old[manual.retainedTeam] ?? []), { ...p, price: manual.price }],
      }))
    } else setPlayers((old) => [...old, p])
    setManual((old) => ({ ...old, name: '' }))
    setManualError('')
  }
  // Excel-compatible example uses the currently selected money unit and
  // overseas rules, so it can be imported unchanged as a quick demonstration.
  function downloadTemplate() {
    const home = rules.overseasMode === 'disabled' ? '' : rules.homeCountry
    const foreign = home.toLowerCase() === 'australia' ? 'England' : 'Australia'
    const mixed = rules.overseasMode === 'limited' || rules.overseasMode === 'unlimited'
    const prices =
      rules.unit === 'rupees'
        ? [5000, 3000, 4000, 6000]
        : rules.unit === 'lakhs'
          ? [30, 50, 30, 75]
          : [100, 150, 100, 200]
    const rows: (string | number)[][] = [
      [
        'name',
        'role',
        'base_price',
        'set',
        'country',
        'overseas',
        'age',
        'club',
        'batting',
        'bowling',
        'photo_url',
        'retained_team',
        'retained_price',
      ],
      [
        'Example Batter',
        'BATTER',
        prices[0],
        'Batters',
        home,
        home ? 'no' : '',
        24,
        'Local Club',
        'RHB',
        '',
        '',
        '',
        '',
      ],
      [
        'Example Bowler',
        'BOWLER',
        prices[1],
        'Bowlers',
        mixed ? foreign : home,
        mixed ? 'yes' : home ? 'no' : '',
        28,
        'Local Club',
        '',
        'Right arm fast',
        '',
        '',
        '',
      ],
      [
        'Example Keeper',
        'WICKETKEEPER',
        prices[2],
        'Keepers',
        home,
        home ? 'no' : '',
        22,
        'Local Club',
        'RHB',
        '',
        '',
        '',
        '',
      ],
      [
        'Example Allrounder',
        'ALL-ROUNDER',
        prices[3],
        'All-rounders',
        home,
        home ? 'no' : '',
        25,
        'Local Club',
        'RHB',
        'Right arm spin',
        '',
        '',
        '',
      ],
    ]
    downloadCsv('auction-player-template-' + rules.unit + '.csv', rows)
  }
  async function save() {
    if (mode === 'ipl2027')
      return act('setup', {
        mode,
        duration: rules.duration,
        resetTimer: rules.resetTimer,
        recallEnabled: rules.recallEnabled,
      })
    if (new Set(teams.map((t) => t.name.trim().toLowerCase())).size !== teams.length) {
      fail('Team names must be unique')
      return false
    }
    if (Object.keys(retained).some((t) => !teams.some((team) => team.name.trim() === t))) {
      fail('Retained players reference an unknown team')
      return false
    }
    const error = validateConfig(config)
    if (error) {
      fail(error)
      return false
    }
    if (errors.length) {
      fail('Resolve CSV errors or explicitly keep only the valid rows.')
      return false
    }
    return act('setup', config)
  }
  const preview = [
    ...players.map((p) => ({ ...p, retainedTeam: '' })),
    ...teams.flatMap((t) => (t.retained ?? []).map((p) => ({ ...p, retainedTeam: t.name }))),
    ...Object.entries(retained).flatMap(([t, ps]) => ps.map((p) => ({ ...p, retainedTeam: t }))),
  ]
  const sets = [...new Set(players.map((p) => p.set || 'General'))]
  return (
    <section className={panel + ' space-y-5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold">Auction setup</h2>
          <p className="mt-1 text-sm text-ink-400">
            Configure the auction before opening the bidding desk.
          </p>
        </div>
        {onCancel && (
          <button className={button} onClick={onCancel}>
            Cancel edit
          </button>
        )}
      </div>
      <nav aria-label="Setup progress" className="flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            disabled={i > step || busy}
            onClick={() => setStep(i)}
            className={
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ' +
              (i === step
                ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                : 'border-navy-700 text-ink-400')
            }
          >
            <span className="grid h-5 w-5 place-items-center rounded-full border border-current">
              {i < step ? <Check size={13} /> : i + 1}
            </span>
            {s}
          </button>
        ))}
      </nav>
      {current === 'Mode' && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {(
              [
                {
                  id: 'ipl2027',
                  title: 'IPL 2027',
                  body: '10 franchises, preloaded auction list and retained squads. IPL rules stay fixed.',
                },
                {
                  id: 'custom',
                  title: 'Custom Mock Auction',
                  body: 'Local tournaments, custom teams, budgets, currency, player pool and rules.',
                },
              ] as const
            ).map((x) => (
              <button
                key={x.id}
                onClick={() => {
                  setMode(x.id)
                  setStep(1)
                }}
                className="interactive-card rounded-xl border border-navy-700 bg-navy-950 p-6 text-left"
              >
                <h3 className="text-xl font-bold">{x.title}</h3>
                <p className="mt-2 text-sm text-ink-400">{x.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-400">
                  Configure <ArrowRight size={15} />
                </span>
              </button>
            ))}
          </div>
          {templates.length > 0 && (
            <div className="flex flex-wrap items-end gap-2 border-t border-navy-700 pt-4">
              <label className={label + ' grow'}>
                Saved auction template
                <select
                  className={field + ' mt-1 block w-full'}
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  <option value="">Choose template</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className={primary}
                disabled={!templateId}
                onClick={() => {
                  const t = templates.find((t) => t.id === templateId)
                  if (t) loadTemplate(t)
                }}
              >
                Load template
              </button>
              <ConfirmAction
                label="Delete template"
                title="Delete saved template?"
                description="This does not affect existing auctions."
                className={danger}
                disabled={!templateId}
                run={async () => {
                  try {
                    await deleteAuctionTemplate(templateId)
                    setTemplates((old) => old.filter((t) => t.id !== templateId))
                    setTemplateId('')
                    return true
                  } catch (e) {
                    fail(String(e))
                    return false
                  }
                }}
              />
            </div>
          )}
        </>
      )}
      {current === 'Rules' && (
        <>
          {mode === 'ipl2027' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Max squad" value="25" />
              <Metric label="Min squad" value="18" />
              <Metric label="Max overseas" value="8" />
              <Metric label="Budget unit" value="₹ lakh" />
            </div>
          ) : (
            <div className={grid}>
              <label className={label}>
                Budget unit
                <select
                  className={field + ' mt-1 block w-full'}
                  value={rules.unit}
                  onChange={(e) => setRule('unit', e.target.value as Unit)}
                >
                  <option value="rupees">Rupees</option>
                  <option value="lakhs">Lakhs / Crores</option>
                  <option value="points">Points</option>
                </select>
              </label>
              <label className={label}>
                Minimum squad (0 = none)
                <input
                  className={field + ' mt-1 block w-full'}
                  type="number"
                  min={0}
                  max={1500}
                  value={rules.minSquad}
                  onChange={(e) => setRule('minSquad', +e.target.value)}
                />
              </label>
              <label className={label}>
                Maximum squad
                <input
                  className={field + ' mt-1 block w-full'}
                  type="number"
                  min={1}
                  max={1500}
                  value={rules.maxSquad}
                  onChange={(e) => setRule('maxSquad', +e.target.value)}
                />
              </label>
              <label className={label}>
                Overseas eligibility
                <select
                  className={field + ' mt-1 block w-full'}
                  value={rules.overseasMode}
                  onChange={(e) => setRule('overseasMode', e.target.value as OverseasMode)}
                >
                  <option value="disabled">Disabled — local auction</option>
                  <option value="unlimited">Enabled — no limit</option>
                  <option value="limited">Enabled — cap per team</option>
                  <option value="local">Local players only</option>
                </select>
              </label>
              {rules.overseasMode !== 'disabled' && (
                <label className={label}>
                  Home country
                  <input
                    className={field + ' mt-1 block w-full'}
                    value={rules.homeCountry}
                    onChange={(e) => setRule('homeCountry', e.target.value)}
                  />
                </label>
              )}
              {rules.overseasMode === 'limited' && (
                <label className={label}>
                  Maximum overseas
                  <input
                    className={field + ' mt-1 block w-full'}
                    type="number"
                    min={0}
                    max={rules.maxSquad}
                    value={rules.maxOverseas}
                    onChange={(e) => setRule('maxOverseas', +e.target.value)}
                  />
                </label>
              )}
              <label className={label}>
                Budget reserve per required slot ({unitLabel(rules.unit)})
                <input
                  className={field + ' mt-1 block w-full'}
                  type="number"
                  min={0}
                  value={rules.reservePerSlot}
                  onChange={(e) => setRule('reservePerSlot', +e.target.value)}
                />
              </label>
              <label className={label}>
                Bid increment
                <select
                  className={field + ' mt-1 block w-full'}
                  value={rules.incrementMode}
                  onChange={(e) => setRule('incrementMode', e.target.value as 'fixed' | 'slabs')}
                >
                  <option value="fixed">Fixed increment</option>
                  <option value="slabs">Tiered (5 / 10 / 20 / 25 / 50)</option>
                </select>
              </label>
              {rules.incrementMode === 'fixed' && (
                <label className={label}>
                  Increment ({unitLabel(rules.unit)})
                  <input
                    type="number"
                    min={1}
                    className={field + ' mt-1 block w-full'}
                    value={rules.increment}
                    onChange={(e) => setRule('increment', +e.target.value)}
                  />
                </label>
              )}
            </div>
          )}
          <div className={grid}>
            <label className={label}>
              Bid timer (10–600 seconds)
              <input
                type="number"
                min={10}
                max={600}
                className={field + ' mt-1 block w-full'}
                value={rules.duration}
                onChange={(e) => setRule('duration', +e.target.value)}
              />
            </label>
            <label className="flex items-center gap-2 self-end rounded-lg border border-navy-700 p-3 text-sm">
              <input
                type="checkbox"
                checked={rules.resetTimer}
                onChange={(e) => setRule('resetTimer', e.target.checked)}
              />{' '}
              Reset timer after every bid
            </label>
            <label className="flex items-center gap-2 self-end rounded-lg border border-navy-700 p-3 text-sm">
              <input
                type="checkbox"
                checked={rules.recallEnabled}
                onChange={(e) => setRule('recallEnabled', e.target.checked)}
              />{' '}
              Final recall round
            </label>
          </div>
          {mode === 'custom' && rules.overseasMode === 'disabled' && (
            <p className="rounded-lg bg-blue-500/10 p-3 text-sm text-blue-400">
              Overseas restrictions and labels are hidden. Country and overseas fields are optional.
            </p>
          )}
        </>
      )}
      {current === 'Teams' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Teams and auction purses</h3>
            <button
              className={button}
              disabled={teams.length >= 32}
              onClick={() =>
                setTeams((old) => [
                  ...old,
                  {
                    name: 'Team ' + (old.length + 1),
                    purse: old[0]?.purse ?? 100000,
                    color: '#2563eb',
                    retained: [],
                  },
                ])
              }
            >
              <Plus size={16} /> Add team
            </button>
          </div>
          <p className="text-sm text-ink-400">
            Starting auction budget is the remaining purse after any retentions. Amounts are in{' '}
            {unitLabel(rules.unit)}.
          </p>
          <div className="space-y-2">
            {teams.map((t, i) => (
              <div
                key={i}
                className="grid grid-cols-[40px_1fr_1fr_auto] items-center gap-2 rounded-xl border border-navy-700 p-2"
              >
                <input
                  aria-label={'Team ' + (i + 1) + ' colour'}
                  type="color"
                  className="h-9 w-9 rounded"
                  value={t.color ?? '#2563eb'}
                  onChange={(e) => updateTeam(i, { color: e.target.value })}
                />
                <input
                  aria-label={'Team ' + (i + 1) + ' name'}
                  className={field}
                  value={t.name}
                  onChange={(e) => updateTeam(i, { name: e.target.value })}
                />
                <input
                  aria-label={'Team ' + (i + 1) + ' purse'}
                  type="number"
                  min={1}
                  className={field}
                  value={t.purse}
                  onChange={(e) => updateTeam(i, { purse: +e.target.value })}
                />
                <button
                  className={danger}
                  disabled={teams.length <= 2}
                  title="Remove team"
                  onClick={() => setTeams((old) => old.filter((_, j) => i !== j))}
                >
                  <Trash2 size={15} />
                </button>
                <input
                  aria-label={'Team ' + (i + 1) + ' logo URL'}
                  placeholder="Optional HTTPS logo URL"
                  type="url"
                  maxLength={500}
                  className={field + ' col-span-4 text-xs'}
                  value={t.logo_url ?? ''}
                  onChange={(e) => updateTeam(i, { logo_url: e.target.value })}
                />
              </div>
            ))}
          </div>
          <button
            className={button}
            onClick={() => setTeams((old) => old.map((t) => ({ ...t, purse: old[0].purse })))}
          >
            Use first team&apos;s purse for all
          </button>
        </div>
      )}
      {current === 'Players' && (
        <div className="space-y-4">
          <div
            className={
              'rounded-xl border-2 border-dashed p-6 text-center ' +
              (dragging ? 'border-blue-500 bg-blue-500/10' : 'border-navy-700 bg-navy-950')
            }
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const f = e.dataTransfer.files[0]
              if (f) void loadFile(f)
            }}
          >
            <UploadCloud className="mx-auto mb-2 text-blue-400" size={32} />
            <h3 className="font-bold">Drag and drop the player CSV</h3>
            <p className="mt-1 text-sm text-ink-400">
              UTF-8 · up to 1,500 players · price in {unitLabel(rules.unit)}
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              ref={inputRef}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void loadFile(f)
                e.target.value = ''
              }}
            />
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button className={primary} onClick={() => inputRef.current?.click()}>
                <FileSpreadsheet size={16} /> Choose CSV
              </button>
              <button className={button} onClick={downloadTemplate}>
                <Download size={16} /> Download template
              </button>
            </div>
          </div>
          {fileName && (
            <p className="text-sm font-semibold">
              {fileName} · {preview.length} valid players
            </p>
          )}
          {errors.length > 0 && (
            <Notice error>
              <strong>{errors.length} validation issues</strong>
              <ul className="mt-1 max-h-32 list-disc overflow-auto pl-5">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
              {preview.length > 0 && (
                <button className={button + ' mt-2'} onClick={() => setErrors([])}>
                  Keep valid rows only
                </button>
              )}
            </Notice>
          )}
          <details className="rounded-xl border border-navy-700 bg-navy-950 p-3">
            <summary className="font-bold">Add a player manually / retained player</summary>
            {manualError && <Notice error>{manualError}</Notice>}
            <div className={grid + ' mt-3'}>
              <input
                className={field}
                placeholder="Player name"
                value={manual.name}
                onChange={(e) => setManual({ ...manual, name: e.target.value })}
              />
              <select
                className={field}
                value={manual.role}
                onChange={(e) => setManual({ ...manual, role: e.target.value })}
              >
                {PLAYER_ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <input
                className={field}
                type="number"
                min={1}
                aria-label="Base price"
                value={manual.base}
                onChange={(e) => setManual({ ...manual, base: +e.target.value })}
              />
              <input
                className={field}
                placeholder="Set"
                value={manual.set}
                onChange={(e) => setManual({ ...manual, set: e.target.value })}
              />
              {rules.overseasMode !== 'disabled' && (
                <>
                  <input
                    className={field}
                    placeholder="Country"
                    value={manual.country}
                    onChange={(e) => setManual({ ...manual, country: e.target.value })}
                  />
                  <label className="flex gap-2 items-center">
                    <input
                      type="checkbox"
                      checked={manual.overseas}
                      onChange={(e) => setManual({ ...manual, overseas: e.target.checked })}
                    />{' '}
                    Overseas
                  </label>
                </>
              )}
              <select
                className={field}
                value={manual.retainedTeam}
                onChange={(e) => setManual({ ...manual, retainedTeam: e.target.value })}
              >
                <option value="">Auction player</option>
                {teams.map((t, i) => (
                  <option key={i} value={t.name.trim()}>
                    Retained: {t.name}
                  </option>
                ))}
              </select>
              {manual.retainedTeam && (
                <input
                  className={field}
                  type="number"
                  min={0}
                  aria-label="Retained price"
                  value={manual.price}
                  onChange={(e) => setManual({ ...manual, price: +e.target.value })}
                />
              )}
              <button className={primary} onClick={addManual}>
                <Plus size={16} /> Add player
              </button>
            </div>
          </details>
          {players.length > 0 && (
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-navy-700 p-3">
              <label className={label}>
                Bulk edit set
                <select
                  className={field + ' block'}
                  value={bulkFrom}
                  onChange={(e) => setBulkFrom(e.target.value)}
                >
                  <option value="">All available players</option>
                  {sets.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className={label}>
                New set
                <input
                  className={field + ' block'}
                  value={bulkSet}
                  onChange={(e) => setBulkSet(e.target.value)}
                  placeholder="Keep current"
                />
              </label>
              <label className={label}>
                New base price
                <input
                  className={field + ' block'}
                  type="number"
                  min={1}
                  value={bulkPrice}
                  onChange={(e) => setBulkPrice(e.target.value)}
                  placeholder="Keep current"
                />
              </label>
              <button
                className={button}
                disabled={
                  (!bulkSet.trim() && !bulkPrice) ||
                  (!!bulkPrice && (!Number.isSafeInteger(+bulkPrice) || +bulkPrice < 1))
                }
                onClick={() => {
                  setPlayers((old) =>
                    old.map((p) =>
                      !bulkFrom || (p.set || 'General') === bulkFrom
                        ? {
                            ...p,
                            ...(bulkSet.trim() ? { set: bulkSet.trim() } : {}),
                            ...(bulkPrice ? { base: +bulkPrice } : {}),
                          }
                        : p,
                    ),
                  )
                  setBulkSet('')
                  setBulkPrice('')
                }}
              >
                Apply to matching
              </button>
            </div>
          )}
          {preview.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-navy-700">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-800 text-xs text-ink-400">
                  <tr>
                    {['Player', 'Role', 'Set', 'Base', 'Retained by', ''].map((v, i) => (
                      <th key={i} className="p-2">
                        {v}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.slice((previewPage - 1) * 15, previewPage * 15).map((p) => (
                    <tr key={p.name} className="border-t border-navy-700">
                      <td className="p-2 font-medium">{p.name}</td>
                      <td className="p-2">{p.role}</td>
                      <td className="p-2">{p.set}</td>
                      <td className="p-2">{formatMoney(p.base ?? p.price ?? 0, rules.unit)}</td>
                      <td className="p-2">{p.retainedTeam || '—'}</td>
                      <td className="p-2">
                        <button
                          className={danger}
                          title="Remove player"
                          onClick={() => {
                            setPlayers((old) => old.filter((x) => x.name !== p.name))
                            setRetained((old) =>
                              Object.fromEntries(
                                Object.entries(old).map(([t, ps]) => [
                                  t,
                                  ps.filter((x) => x.name !== p.name),
                                ]),
                              ),
                            )
                            setTeams((old) =>
                              old.map((t) => ({
                                ...t,
                                retained: t.retained?.filter((x) => x.name !== p.name),
                              })),
                            )
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between p-2">
                <button
                  className={button}
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="self-center text-xs text-ink-400">
                  {previewPage} / {Math.ceil(preview.length / 15)}
                </span>
                <button
                  className={button}
                  disabled={previewPage * 15 >= preview.length}
                  onClick={() => setPreviewPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {current === 'Review' && (
        <div className="space-y-3">
          <h3 className="font-bold">Review auction rules</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Mode" value={mode === 'ipl2027' ? 'IPL 2027' : 'Custom'} />
            <Metric label="Teams" value={mode === 'ipl2027' ? 10 : teams.length} />
            <Metric
              label="Auction players"
              value={mode === 'ipl2027' ? 'Preset' : players.length}
            />
            <Metric label="Timer" value={rules.duration + 's'} />
          </div>
          <p className="text-sm text-ink-400">
            The auction opens in the participant lobby. Setup rules are locked once live.
          </p>
          <ConfirmAction
            className={primary}
            label="Save setup and open lobby"
            title="Save auction configuration?"
            description="Review teams and players once more. No bidding starts until an authorised auctioneer starts the auction."
            disabled={busy}
            run={async () => {
              if (mode === 'custom') {
                const error = validateConfig(config)
                if (error || errors.length) {
                  fail(error ?? 'Resolve CSV errors first')
                  return false
                }
              }
              return save()
            }}
          />
        </div>
      )}
      {step > 0 && (
        <div className="flex justify-between border-t border-navy-700 pt-4">
          <button className={button} disabled={busy} onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft size={16} /> Back
          </button>
          {step < steps.length - 1 && (
            <button className={primary} disabled={busy} onClick={() => setStep((s) => s + 1)}>
              Continue <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
