'use client'
import { useConfirmation } from '@/components/use-confirmation'

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  LoaderCircle,
  Pause,
  Play,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react'
import { importQuiz, startQuizImport, recordQuizImportIssues } from '@/features/admin/import-quiz'
import {
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  IMPORT_BATCH_SIZE,
  parseQuizCsv,
  quizImportBatches,
  toQuizCsv,
  validateImportQuestions,
  type CsvQuestion,
} from '@/features/admin/quiz-import-validation'
import type { QuizCategory } from '@/features/admin/quiz-list'
import QuizImportReference, { downloadCsv } from '@/components/admin/quiz-import-reference'
import QuizImportPreview, { type ImportRowResult } from '@/components/admin/quiz-import-preview'

type Phase = 'idle' | 'reading' | 'ready' | 'importing' | 'paused' | 'complete'
type SelectedFile = { name: string; size: number }

const formatCount = (count: number) => count.toLocaleString('en-IN')
const formatSize = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1000))} KB`

function ErrorNotice({ title, message }: { title: string; message: string }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-status-error"
    >
      <AlertCircle size={22} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-bold">{title}</p>
        <p className="mt-1 break-words text-sm leading-relaxed">{message}</p>
      </div>
    </div>
  )
}

export default function ImportForm({ categories }: { categories: QuizCategory[] }) {
  const { ask, confirmation } = useConfirmation()

  const [file, setFile] = useState<SelectedFile | null>(null)
  const [rows, setRows] = useState<CsvQuestion[]>([])
  const [phase, setPhase] = useState<Phase>('idle')
  const [fileVersion, setFileVersion] = useState(0)
  const [fileError, setFileError] = useState('')
  const [runError, setRunError] = useState('')
  const [publish, setPublish] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [pausing, setPausing] = useState(false)
  const [results, setResults] = useState<ImportRowResult[]>([])
  const [batchId, setBatchId] = useState('')
  const sessionKeyRef = useRef('')
  const batchIdRef = useRef('')
  const invalidLoggedRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const readingRef = useRef(false)
  const runningRef = useRef(false)
  const pauseRef = useRef(false)

  const categoryIds = useMemo(
    () => new Set(categories.map((category) => String(category.id))),
    [categories],
  )
  const checked = useMemo(() => validateImportQuestions(rows, categoryIds), [rows, categoryIds])
  const ready = useMemo(() => checked.filter((row) => !row.issues.length), [checked])
  const invalid = checked.length - ready.length
  const byLine = useMemo(() => new Map(results.map((result) => [result.line, result])), [results])
  const imported = results.filter((result) => result.ok).length
  const failed = results.length - imported
  const pending = ready.length - results.length
  const progress = ready.length ? Math.round((results.length / ready.length) * 100) : 0
  const isReading = phase === 'reading'
  const isImporting = phase === 'importing'
  const locked = isReading || isImporting
  const started = isImporting || phase === 'paused' || phase === 'complete'

  // Closing the tab mid-import can interrupt an in-flight batch. Completed
  // database writes are retained; they are not rolled back by the browser.
  useEffect(() => {
    if (!isImporting) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isImporting])

  async function clearFile() {
    if (readingRef.current || runningRef.current) return
    if (
      phase === 'paused' &&
      !(await ask(
        'Remove this file?',
        'Imported questions will remain in your quiz bank. The remaining rows will be discarded.',
        'Remove file',
      ))
    )
      return
    setRows([])
    setResults([])
    setBatchId('')
    batchIdRef.current = ''
    sessionKeyRef.current = ''
    invalidLoggedRef.current = false
    setFile(null)
    setFileError('')
    setRunError('')
    setPublish(false)
    setPhase('idle')
    setFileVersion((value) => value + 1)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function chooseFile(selected: File) {
    if (readingRef.current || runningRef.current) return
    if (
      phase === 'paused' &&
      !(await ask(
        'Replace the current file?',
        'Imported questions will remain in your quiz bank. The new file will replace the unfinished rows.',
        'Replace file',
      ))
    )
      return
    readingRef.current = true
    setFile({ name: selected.name, size: selected.size })
    setRows([])
    setResults([])
    setBatchId('')
    batchIdRef.current = ''
    sessionKeyRef.current = ''
    invalidLoggedRef.current = false
    setFileError('')
    setRunError('')
    setPublish(false)
    setFileVersion((value) => value + 1)
    setPhase('reading')
    try {
      if (!selected.name.toLowerCase().endsWith('.csv')) {
        throw new Error(
          'Only .csv files are supported. Open your Excel workbook and save it as CSV UTF-8 (Comma delimited).',
        )
      }
      if (selected.size > MAX_IMPORT_BYTES) {
        throw new Error(
          `Your file is ${formatSize(selected.size)}. The maximum file size is ${formatSize(MAX_IMPORT_BYTES)}. Split your question bank into smaller CSV files.`,
        )
      }
      let text: string
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer())
      } catch {
        throw new Error(
          'The file could not be read as UTF-8. Save it again using the CSV UTF-8 format in Excel.',
        )
      }
      setRows(parseQuizCsv(text))
      setPhase('ready')
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'The selected file could not be read.')
      setPhase('idle')
    } finally {
      readingRef.current = false
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (!locked && event.dataTransfer.files[0]) void chooseFile(event.dataTransfer.files[0])
  }

  async function runImport() {
    if (runningRef.current || readingRef.current || !file || !ready.length || pending <= 0) return
    if (
      phase === 'ready' &&
      publish &&
      !(await ask(
        'Publish imported questions?',
        `Up to ${formatCount(ready.length)} questions will become available in public quizzes as soon as they are imported.`,
        'Import and publish',
      ))
    )
      return

    runningRef.current = true
    pauseRef.current = false
    setPausing(false)
    setRunError('')
    setPhase('importing')
    const remaining = ready.filter((row) => !byLine.has(row.line))
    // Only send a bounded batch. A 10,000-question file is never posted in one request.
    const batches = quizImportBatches(remaining)
    let processed = results.length

    try {
      if (!sessionKeyRef.current) sessionKeyRef.current = crypto.randomUUID()
      if (!batchIdRef.current) {
        batchIdRef.current = await startQuizImport({
          key: sessionKeyRef.current,
          file: file.name,
          total: checked.length,
          valid: ready.length,
          publish,
        })
        setBatchId(batchIdRef.current)
      }
      const id = batchIdRef.current
      if (!invalidLoggedRef.current) {
        const issues = checked
          .filter((row) => row.issues.length)
          .map((row) => ({
            line: row.line,
            question: row.record.question,
            issue: row.issues.join(' '),
          }))
        for (let start = 0; start < issues.length; start += IMPORT_BATCH_SIZE) {
          await recordQuizImportIssues(id, issues.slice(start, start + IMPORT_BATCH_SIZE))
          if (pauseRef.current) {
            setPhase('paused')
            return
          }
        }
        invalidLoggedRef.current = true
      }
      for (const batch of batches) {
        const received = await importQuiz(
          id,
          batch.map((row) => ({ line: row.line, record: row.record })),
        )
        if (!Array.isArray(received) || received.length !== batch.length) {
          throw new Error('The server did not return a complete batch result.')
        }
        const confirmed = received.map((result, index) => ({ ...result, line: batch[index].line }))
        setResults((previous) => [...previous, ...confirmed])
        processed += confirmed.length
        if (pauseRef.current && processed < ready.length) {
          setPhase('paused')
          return
        }
      }
      setPhase('complete')
    } catch {
      setRunError(
        'Import interrupted before the last batch could be confirmed. Completed questions are kept in Supabase. Resume to retry unconfirmed and remaining rows; recorded batch receipts prevent reinserting completed lines. If the batch was stopped, review it in Import History.',
      )
      setPhase('paused')
    } finally {
      runningRef.current = false
      setPausing(false)
    }
  }

  function downloadIssues() {
    const report = checked.flatMap((row) => {
      const result = byLine.get(row.line)
      const messages = [...row.issues, ...(result && !result.ok ? [result.message] : [])]
      if (phase === 'paused' && !messages.length && !result)
        messages.push('Not confirmed or not yet processed.')
      return messages.length ? [[row.line, row.record.question, messages.join(' | ')]] : []
    })
    downloadCsv('cricketiq-import-issues.csv', toQuizCsv(['csv_line', 'question', 'issue'], report))
  }

  return (
    <div className="space-y-6">
      {confirmation}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Upload question bank</h2>
              <p className="mt-1 text-sm text-ink-400">
                Choose one CSV file to validate before saving.
              </p>
            </div>
            <span className="rounded-lg border border-navy-700 bg-navy-800 px-3 py-1 text-xs font-semibold text-ink-400">
              CSV
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload CSV question bank"
            disabled={locked}
            className="sr-only"
            onChange={(event) => {
              const selected = event.target.files?.[0]
              if (selected) void chooseFile(selected)
            }}
          />

          <div
            onDragOver={(event) => {
              event.preventDefault()
              if (!locked) setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition sm:py-10 ${dragging ? 'border-blue-500 bg-blue-500/10' : fileError ? 'border-red-500/50 bg-red-500/5' : 'border-navy-700 bg-navy-950/60'}`}
          >
            <div className="mb-3 rounded-2xl bg-blue-500/10 p-4 text-blue-400">
              {isReading ? (
                <LoaderCircle size={32} className="animate-spin" />
              ) : (
                <UploadCloud size={32} strokeWidth={1.7} />
              )}
            </div>
            <p className="text-base font-bold">
              {isReading ? 'Reading and validating CSV…' : 'Drag and drop a CSV file here'}
            </p>
            <p className="mt-1 text-sm text-ink-400">or browse files on your computer</p>
            <button
              type="button"
              disabled={locked}
              onClick={() => inputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <FileSpreadsheet size={17} /> {file ? 'Choose another file' : 'Choose CSV file'}
            </button>
            <p className="mt-3 text-xs text-ink-400">
              Up to {formatCount(MAX_IMPORT_ROWS)} questions · {formatSize(MAX_IMPORT_BYTES)}{' '}
              maximum
            </p>
          </div>

          {file && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-navy-700 bg-navy-800/60 p-3">
              <div
                className={`rounded-lg p-2 ${fileError ? 'bg-red-500/10 text-status-error' : 'bg-emerald-500/10 text-status-success'}`}
              >
                <FileSpreadsheet size={23} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-semibold">{file.name}</p>
                <p className="mt-0.5 text-xs text-ink-400">
                  {formatSize(file.size)}
                  {rows.length ? ` · ${formatCount(rows.length)} question rows` : ''}
                </p>
              </div>
              {rows.length > 0 && (
                <CheckCircle2
                  className="text-status-success"
                  size={19}
                  aria-label="CSV read successfully"
                />
              )}
              <button
                type="button"
                title="Remove file"
                aria-label="Remove selected file"
                disabled={locked}
                onClick={clearFile}
                className="rounded-md border border-navy-700 p-2 text-ink-400 hover:bg-navy-950 disabled:opacity-40"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {fileError && <ErrorNotice title="Unable to read CSV" message={fileError} />}

          <div className="flex items-start gap-2 rounded-lg border border-navy-700 bg-navy-950/50 p-3 text-xs leading-relaxed text-ink-400">
            <ShieldCheck size={17} className="shrink-0 text-blue-400" />
            <p>
              Validation is read-only. Nothing is written to Supabase until you start the import.
            </p>
          </div>
        </section>
        <QuizImportReference categories={categories} />
      </div>

      {checked.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Total questions',
                value: checked.length,
                icon: FileSpreadsheet,
                color: 'text-blue-400',
                bg: 'bg-blue-500/10',
              },
              {
                label: 'Ready to import',
                value: pending,
                icon: CheckCircle2,
                color: 'text-status-success',
                bg: 'bg-emerald-500/10',
              },
              {
                label: 'Needs attention',
                value: invalid + failed,
                icon: AlertCircle,
                color: 'text-status-error',
                bg: 'bg-red-500/10',
              },
              {
                label: 'Imported',
                value: imported,
                icon: Database,
                color: 'text-status-success',
                bg: 'bg-emerald-500/10',
              },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="rounded-xl border border-navy-700 bg-navy-900 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-ink-400 sm:text-sm">{label}</p>
                  <span className={`shrink-0 rounded-lg p-2 ${bg} ${color}`}>
                    <Icon size={17} />
                  </span>
                </div>
                <p className={`mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl ${color}`}>
                  {formatCount(value)}
                </p>
              </div>
            ))}
          </div>

          {invalid > 0 && (
            <ErrorNotice
              title={`${formatCount(invalid)} ${invalid === 1 ? 'row needs' : 'rows need'} attention`}
              message="Invalid rows and duplicate questions within this file will be skipped. Review their individual reasons in the Issues tab or download the issue report. Existing database duplicates are checked during import."
            />
          )}

          <section className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-5 sm:p-6">
            <div>
              <h2 className="text-lg font-bold">Import settings</h2>
              <p className="mt-1 text-sm text-ink-400">
                Only validated questions are submitted. Existing database questions are not
                overwritten.
              </p>
            </div>
            <fieldset disabled={started} className="grid gap-3 sm:grid-cols-2 disabled:opacity-70">
              <legend className="sr-only">Publication mode</legend>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${!publish ? 'border-blue-500 bg-blue-500/5' : 'border-navy-700 bg-navy-950/40'}`}
              >
                <input
                  type="radio"
                  name="publish"
                  checked={!publish}
                  onChange={() => setPublish(false)}
                  className="mt-1 accent-blue-500"
                />
                <ShieldCheck size={21} className="shrink-0 text-blue-400" />
                <span>
                  <span className="block text-sm font-bold">Save as drafts</span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink-400">
                    Review and publish later from Quiz Admin.
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${publish ? 'border-orange-500 bg-orange-500/5' : 'border-navy-700 bg-navy-950/40'}`}
              >
                <input
                  type="radio"
                  name="publish"
                  checked={publish}
                  onChange={() => setPublish(true)}
                  className="mt-1 accent-orange-500"
                />
                <Globe size={21} className="shrink-0 text-orange-400" />
                <span>
                  <span className="block text-sm font-bold">Publish immediately</span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink-400">
                    Make successfully imported questions available for public quizzes.
                  </span>
                </span>
              </label>
            </fieldset>

            {started && (
              <div className="space-y-3 rounded-xl border border-navy-700 bg-navy-950 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold" role="status">
                    {isImporting ? (
                      <LoaderCircle size={18} className="animate-spin text-blue-400" />
                    ) : phase === 'complete' ? (
                      <CheckCircle2
                        size={18}
                        className={failed ? 'text-status-warning' : 'text-status-success'}
                      />
                    ) : (
                      <Pause size={18} className="text-status-warning" />
                    )}
                    {isImporting
                      ? pausing
                        ? 'Pausing after this batch…'
                        : 'Importing questions…'
                      : phase === 'complete'
                        ? 'Import finished'
                        : 'Import paused'}
                  </div>
                  <p className="font-semibold tabular-nums">{progress}%</p>
                </div>
                <progress
                  aria-label="Question import progress"
                  value={results.length}
                  max={ready.length || 1}
                  className="block h-2.5 w-full overflow-hidden rounded-full accent-blue-500"
                />
                <p className="text-xs tabular-nums text-ink-400">
                  {formatCount(results.length)} of {formatCount(ready.length)} validated rows
                  processed · {formatCount(imported)} imported · {formatCount(failed)} failed
                </p>
                {isImporting && (
                  <p className="text-xs text-ink-400">
                    Keep this tab open. Import progress updates after each small database batch.
                  </p>
                )}
              </div>
            )}

            {runError && <ErrorNotice title="Import interrupted" message={runError} />}
            {phase === 'complete' && (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-lg border p-4 ${failed ? 'border-red-500/40 bg-red-500/10 text-status-error' : 'border-emerald-500/40 bg-emerald-500/10 text-status-success'}`}
              >
                {failed ? (
                  <AlertCircle className="shrink-0" size={20} />
                ) : (
                  <CheckCircle2 className="shrink-0" size={20} />
                )}
                <div>
                  <p className="font-semibold">
                    {formatCount(imported)} {imported === 1 ? 'question' : 'questions'} imported{' '}
                    {publish ? 'and published' : 'as drafts'}.
                  </p>
                  <p className="mt-1 text-sm">
                    {failed
                      ? `${formatCount(failed)} validated rows could not be imported. Open the Issues tab for database errors.`
                      : 'All validated rows were processed successfully.'}
                    {invalid > 0 && ` ${formatCount(invalid)} invalid file rows were skipped.`}
                  </p>
                </div>
              </div>
            )}
            {batchId && (
              <p className="text-sm text-ink-400">
                Import batch:{' '}
                <Link
                  href={`/admin/quiz/history?batch=${batchId}`}
                  className="font-semibold text-blue-400 cricket-inline-action"
                >
                  IMP-{batchId}
                </Link>{' '}
                · Stored in Import History
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {!started && (
                <button
                  type="button"
                  disabled={!ready.length}
                  onClick={() => void runImport()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-5 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Database size={18} /> Import {formatCount(ready.length)} valid questions
                </button>
              )}
              {isImporting && (
                <button
                  type="button"
                  disabled={pausing}
                  onClick={() => {
                    pauseRef.current = true
                    setPausing(true)
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-navy-700 px-4 py-2.5 text-sm font-semibold hover:bg-navy-800 disabled:opacity-50"
                >
                  <Pause size={17} /> {pausing ? 'Pausing…' : 'Pause after current batch'}
                </button>
              )}
              {phase === 'paused' && pending > 0 && (
                <button
                  type="button"
                  onClick={() => void runImport()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-5 py-3 text-sm font-bold text-white hover:opacity-90"
                >
                  <Play size={17} /> Resume import
                </button>
              )}
              {!isImporting && (invalid > 0 || failed > 0 || phase === 'paused') && (
                <button
                  type="button"
                  onClick={downloadIssues}
                  className="inline-flex items-center gap-2 rounded-lg border border-navy-700 px-4 py-2.5 text-sm font-semibold hover:bg-navy-800"
                >
                  <Download size={17} /> Download issue report
                </button>
              )}
              {phase === 'complete' && (
                <Link
                  href={publish ? '/admin/quiz?status=published' : '/admin/quiz?status=draft'}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  {publish ? 'View published questions' : 'Review drafts'} <ArrowRight size={17} />
                </Link>
              )}
            </div>
          </section>

          <QuizImportPreview
            key={fileVersion}
            rows={checked}
            results={results}
            categories={categories}
          />
        </>
      )}
    </div>
  )
}
