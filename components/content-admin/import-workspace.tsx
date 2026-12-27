'use client'

import { useRef, useState } from 'react'
import { Download, UploadCloud, LoaderCircle, CheckCircle2, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import {
  beginContentImport,
  checkContentDuplicates,
  importContentChunk,
} from '@/features/content-admin/actions'
import {
  base,
  CMS_MAX_BYTES,
  CMS_MAX_ROWS,
  csvValues,
  HEADERS,
  inputRecord,
  label,
  noun,
  parseContentCsv,
  type Kind,
  type CmsCsvRow,
  type Receipt,
} from '@/features/content-admin/model'
import { toQuizCsv } from '@/features/admin/quiz-import-validation'
import { button, primary, field, panel, Metric, Notice } from '@/components/auction/ui'

// Export helper protects spreadsheet cells against formula execution (same as Quiz).
export function downloadCsvFile(
  name: string,
  headers: readonly string[],
  rows: readonly (readonly (number | string)[])[],
) {
  const u = URL.createObjectURL(
    new Blob([toQuizCsv(headers, rows)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 500)
}
// Bound by bytes as well as row count to stay below Server Action body limits.
function chunks(rows: CmsCsvRow[]) {
  const result: CmsCsvRow[][] = []
  let current: CmsCsvRow[] = [],
    size = 0
  for (const row of rows) {
    const n = new TextEncoder().encode(JSON.stringify(row)).length
    if (current.length && (current.length >= 50 || size + n > 200000)) {
      result.push(current)
      current = []
      size = 0
    }
    current.push(row)
    size += n
  }
  if (current.length) result.push(current)
  return result
}
const err = (e: unknown) => (e instanceof Error ? e.message : String(e))

export default function ImportWorkspace({ kind }: { kind: Kind }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const paused = useRef(false)
  const running = useRef(false)
  const session = useRef('')
  const batchRef = useRef(0)
  const completed = useRef(new Map<number, Receipt>())
  const [file, setFile] = useState('')
  const [rows, setRows] = useState<CmsCsvRow[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [publish, setPublish] = useState(false)
  const [drag, setDrag] = useState(false)
  const [batch, setBatch] = useState(0)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const valid = rows.filter((r) => !r.issues.length && !r.duplicate).length
  const inFileDuplicate = (r: CmsCsvRow) =>
    r.issues.some((i) => i.startsWith('Duplicate in this file'))
  const invalid = rows.filter((r) => r.issues.length && !inFileDuplicate(r)).length
  const duplicates = rows.filter((r) => r.duplicate || inFileDuplicate(r)).length
  const imported = receipts.filter((r) => r.outcome === 'imported').length
  const failed = receipts.filter((r) => r.outcome !== 'imported').length
  const rmap = new Map(receipts.map((r) => [r.csv_line, r]))
  const preview = rows.filter(
    (r) =>
      (filter === 'all' ||
        (filter === 'ready' && !r.issues.length && !r.duplicate) ||
        (filter === 'issues' && (r.issues.length > 0 || !!r.duplicate)) ||
        (filter === 'warnings' && r.warning.length > 0)) &&
      (!search ||
        [r.record.title, r.record.content].join(' ').toLowerCase().includes(search.toLowerCase())),
  )
  const shown = preview.slice((page - 1) * 20, page * 20)
  async function load(f: File | undefined) {
    if (!f || running.current) return
    setError('')
    setRows([])
    setReceipts([])
    setStatus('')
    setFile(f.name)
    setBatch(0)
    batchRef.current = 0
    completed.current.clear()
    session.current = ''
    setPage(1)
    if (!f.name.toLowerCase().endsWith('.csv') || f.size > CMS_MAX_BYTES) {
      setError('Choose a UTF-8 CSV file under 1 MB (500 rows maximum).')
      return
    }
    setBusy(true)
    running.current = true
    try {
      const parsed = parseContentCsv(kind, await f.text())
      const found = new Map<number, { id: number; trash: boolean }>()
      setStatus('Checking existing records…')
      for (const group of chunks(parsed.filter((r) => !r.issues.length))) {
        for (const item of await checkContentDuplicates(
          kind,
          group.map(({ line, record }) => ({ line, record })),
        ))
          found.set(item.line, item)
      }
      setRows(parsed.map((r) => ({ ...r, duplicate: found.get(r.line) })))
      session.current = crypto.randomUUID()
      setStatus('Validation complete. Review the preview, then import.')
    } catch (e) {
      setError(err(e))
      setStatus('')
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  async function run() {
    if (running.current || !rows.length || receipts.length === rows.length) return
    running.current = true
    paused.current = false
    setBusy(true)
    setError('')
    setStatus('Importing…')
    try {
      if (!batchRef.current) {
        batchRef.current = await beginContentImport(
          kind,
          session.current,
          file,
          rows.length,
          publish,
        )
        setBatch(batchRef.current)
      }
      for (const group of chunks(
        rows
          .filter((r) => !completed.current.has(r.line))
          .map((r) =>
            r.issues.length
              ? {
                  ...r,
                  record: inputRecord(kind, {
                    title: r.record.title.slice(0, 250),
                    content: r.record.content.slice(0, 1000),
                  }),
                  issues: r.issues.map((x) => x.slice(0, 1000)),
                  warning: [],
                }
              : r,
          ),
      )) {
        if (paused.current) break
        const result = await importContentChunk(kind, batchRef.current, group)
        result.forEach((r) => completed.current.set(r.csv_line, r))
        setReceipts([...completed.current.values()])
      }
      setStatus(
        completed.current.size === rows.length
          ? 'Import complete. Results are saved in import history.'
          : 'Paused. Already imported rows are saved.',
      )
    } catch (e) {
      setError(err(e))
      setStatus('Import interrupted. Resume to retry; saved receipts prevent duplicates.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  const example =
    kind === 'guess'
      ? [
          inputRecord(kind, {
            player_name: 'Example Player',
            country: 'India',
            era: 'Modern',
            role: 'Batter',
            difficulty: 'Medium',
            hint: 'Replace with a verified achievement',
          }),
          inputRecord(kind, {
            player_name: 'Example Player',
            country: 'India',
            era: 'Modern',
            role: 'Batter',
            difficulty: 'Hard',
            hint: 'Add a different verified clue',
          }),
        ]
      : [
          inputRecord(kind, {
            event_date: '2000-01-01',
            title: 'Example event',
            description: 'Replace with verified historical information',
            category: 'History',
          }),
        ]
  return (
    <div className="space-y-4">
      <section className={panel + ' space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Upload {noun(kind)}</h2>
            <p className="text-sm text-ink-400">
              Validate against the existing bank before importing.{' '}
              {kind === 'guess'
                ? 'One row per clue; repeat player names with different hints.'
                : 'One row per historical event.'}
            </p>
          </div>
          <button
            className={button}
            onClick={() =>
              downloadCsvFile(
                kind + '-import-template.csv',
                HEADERS[kind],
                example.map((r) => csvValues(kind, r)),
              )
            }
          >
            <Download size={16} /> CSV template
          </button>
        </div>
        <div
          className={
            'rounded-xl border-2 border-dashed p-8 text-center transition ' +
            (drag ? 'border-blue-500 bg-blue-500/10' : 'border-navy-700 bg-navy-950')
          }
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            void load(e.dataTransfer.files[0])
          }}
        >
          <UploadCloud className="mx-auto text-blue-400" size={34} />
          <p className="mt-3 font-bold">{file || 'Drag & drop your CSV file'}</p>
          <p className="mt-1 text-xs text-ink-400">UTF-8 CSV · up to {CMS_MAX_ROWS} rows · 1 MB</p>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="Choose CSV file"
            disabled={busy}
            onChange={(e) => {
              void load(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <button
            className={button + ' mt-3'}
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            Choose file
          </button>
        </div>
        <details>
          <summary className="cursor-pointer font-semibold">Supported CSV columns</summary>
          <p className="mt-2 break-words text-sm text-ink-400">{HEADERS[kind].join(', ')}</p>
          <p className="text-sm text-ink-400">
            Use the template; the import publication switch overrides CSV status. URLs are optional.
            Exact duplicates in Trash also count as duplicates.
          </p>
        </details>
        {error && <Notice error>{error}</Notice>}
        {status && (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-400">
            {busy ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <CheckCircle2 size={16} />
            )}{' '}
            {status}
          </p>
        )}
      </section>
      {!!rows.length && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Total CSV rows" value={rows.length} />
            <Metric label="Ready" value={valid} color="text-status-success" />
            <Metric label="Invalid" value={invalid} color="text-status-error" />
            <Metric label="Duplicate rows" value={duplicates} color="text-status-warning" />
          </div>
          <section className={panel + ' space-y-3'}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Preview</h2>
              <input
                className={field}
                placeholder="Search preview"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
              <select
                className={field}
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="all">All rows</option>
                <option value="ready">Ready</option>
                <option value="issues">Invalid / duplicate</option>
                <option value="warnings">Warnings</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-700 text-ink-400">
                    <th className="p-2">Line</th>
                    <th>{kind === 'guess' ? 'Player / hint' : 'Event / date'}</th>
                    <th>Validation</th>
                    <th>Hints / issues</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.line} className="border-b border-navy-700">
                      <td className="p-2">{r.line}</td>
                      <td className="max-w-sm p-2">
                        <b>{r.record.title || 'Untitled'}</b>
                        <p className="break-words text-xs text-ink-400">
                          {kind === 'guess'
                            ? r.record.country +
                              ' · ' +
                              r.record.difficulty +
                              ' · ' +
                              r.record.content
                            : r.record.event_date + ' · ' + r.record.category}
                        </p>
                      </td>
                      <td
                        className={
                          'p-2 ' +
                          (rmap.get(r.line)?.outcome === 'imported' ||
                          (!r.issues.length && !r.duplicate && !rmap.has(r.line))
                            ? 'text-status-success'
                            : 'text-status-error')
                        }
                      >
                        {rmap.get(r.line)?.outcome ??
                          (r.duplicate || inFileDuplicate(r)
                            ? 'Duplicate'
                            : r.issues.length
                              ? 'Invalid'
                              : 'Ready')}
                      </td>
                      <td className="max-w-xs p-2 text-xs">
                        {r.issues.map((v) => (
                          <p key={v} className="text-status-error">
                            {v}
                          </p>
                        ))}
                        {r.duplicate && (
                          <p className="text-status-warning">
                            Record #{r.duplicate.id}
                            {r.duplicate.trash ? ' in Trash' : ''}
                          </p>
                        )}
                        {r.warning.map((v) => (
                          <p className="text-status-warning" key={v}>
                            <AlertCircle size={12} className="inline" /> {v}
                          </p>
                        ))}
                        {rmap.has(r.line) && <p>{rmap.get(r.line)?.message}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between">
              <button
                className={button}
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="text-sm">
                {preview.length} matches · page {page}
              </span>
              <button
                className={button}
                disabled={page * 20 >= preview.length}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </section>
          <section className={panel + ' space-y-3'}>
            <h2 className="font-bold">Import settings &amp; progress</h2>
            <label className="flex gap-2 items-center">
              <input
                type="checkbox"
                checked={publish}
                disabled={busy || !!batch}
                onChange={(e) => setPublish(e.target.checked)}
              />{' '}
              Publish immediately (unchecked: save as drafts)
            </label>
            <progress className="w-full" max={rows.length} value={receipts.length} />
            <p className="text-sm text-ink-400">
              {receipts.length}/{rows.length} processed · {imported} imported · {failed} not
              imported
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                disabled={busy || receipts.length === rows.length}
                onClick={() => void run()}
              >
                {batch ? 'Resume import' : 'Import ' + noun(kind)}
              </button>
              {busy && batch > 0 && (
                <button
                  className={button}
                  onClick={() => {
                    paused.current = true
                    setStatus('Pausing after the current batch…')
                  }}
                >
                  Pause
                </button>
              )}
              <button
                className={button}
                onClick={() =>
                  downloadCsvFile(
                    kind + '-import-issues.csv',
                    ['line', 'title', 'issue'],
                    rows
                      .filter(
                        (r) =>
                          r.issues.length ||
                          r.duplicate ||
                          (rmap.get(r.line) && rmap.get(r.line)?.outcome !== 'imported'),
                      )
                      .map((r) => [
                        r.line,
                        r.record.title,
                        [
                          ...r.issues,
                          ...(r.duplicate ? ['Existing duplicate'] : []),
                          rmap.get(r.line)?.message ?? '',
                        ]
                          .filter(Boolean)
                          .join('; '),
                      ]),
                  )
                }
              >
                Download issue report
              </button>
              {!!batch && (
                <Link className={button} href={base(kind) + '/imports?batch=' + batch}>
                  Import history #{batch}
                </Link>
              )}
            </div>
            <p className="text-xs text-ink-400">
              Closing this page keeps completed database rows and receipts; resume is available in
              this page session. Duplicate rows are reported without overwriting existing records.
            </p>
          </section>
        </>
      )}
      <Link className="cricket-inline-action text-sm" href={base(kind)}>
        Back to {label(kind)}
      </Link>
    </div>
  )
}
