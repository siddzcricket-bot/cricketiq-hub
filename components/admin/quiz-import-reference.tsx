'use client'

import { Download, FileSpreadsheet, Table2 } from 'lucide-react'
import { DIFFICULTIES, ERAS, QUIZ_FORMATS } from '@/features/admin/quiz-list-params'
import type { QuizCategory } from '@/features/admin/quiz-list'
import { QUIZ_IMPORT_HEADERS, toQuizCsv } from '@/features/admin/quiz-import-validation'

export function downloadCsv(name: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8;' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function QuizImportReference({ categories }: { categories: QuizCategory[] }) {
  function downloadTemplate() {
    // Include a usable example to demonstrate column order and answer syntax.
    downloadCsv(
      'cricketiq-quiz-template.csv',
      toQuizCsv(QUIZ_IMPORT_HEADERS, [
        [
          'How many legal deliveries are in a standard over?',
          'Four',
          'Five',
          'Six',
          'Eight',
          'C',
          'A standard over consists of six legal deliveries.',
          '',
          'other',
          'beginner',
          '',
        ],
      ]),
    )
  }

  return (
    <aside className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-5">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-500/10 p-2 text-blue-400">
          <FileSpreadsheet size={22} />
        </div>
        <div>
          <h2 className="font-bold">Prepare your CSV</h2>
          <p className="text-xs text-ink-400">Use the supported column names.</p>
        </div>
      </div>
      <button
        type="button"
        onClick={downloadTemplate}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500/50 bg-blue-500/5 px-4 py-3 text-sm font-semibold text-blue-400 transition hover:bg-blue-500/15"
      >
        <Download size={17} /> Download template
      </button>
      <p className="text-xs leading-relaxed text-ink-400">
        Includes an example question. Replace it with your own rows, then save from Excel as{' '}
        <strong className="text-ink-100">CSV UTF-8 (Comma delimited)</strong>.
      </p>
      <div className="space-y-2 border-t border-navy-700 pt-4 text-xs">
        <p className="font-semibold text-ink-100">Required columns</p>
        <div className="flex flex-wrap gap-1.5">
          {QUIZ_IMPORT_HEADERS.slice(0, 7).map((field) => (
            <code key={field} className="rounded bg-navy-800 px-2 py-1 text-ink-100">
              {field}
            </code>
          ))}
        </div>
        <p className="text-ink-400">
          Use A, B, C or D in the <code>correct</code> column.
        </p>
      </div>
      <details className="rounded-lg border border-navy-700 bg-navy-950 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">
          Optional fields & accepted values
        </summary>
        <dl className="mt-3 space-y-3 text-xs leading-relaxed">
          <div>
            <dt className="font-semibold">era</dt>
            <dd className="text-ink-400">{ERAS.join(', ')}</dd>
          </div>
          <div>
            <dt className="font-semibold">format</dt>
            <dd className="text-ink-400">
              {QUIZ_FORMATS.map((format) => format.value).join(', ')}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">difficulty</dt>
            <dd className="text-ink-400">
              {DIFFICULTIES.map((item) => item.value).join(', ')}. Blank defaults to beginner.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">category_id</dt>
            <dd className="text-ink-400">Use an existing numeric ID. Blank means uncategorised.</dd>
          </div>
        </dl>
      </details>
      <details className="rounded-lg border border-navy-700 bg-navy-950 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">
          Category ID reference ({categories.length})
        </summary>
        <div className="mt-3 space-y-3">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'cricketiq-category-ids.csv',
                toQuizCsv(
                  ['category_id', 'name', 'type', 'active'],
                  categories.map((category) => [
                    category.id,
                    category.name,
                    category.type,
                    String(category.is_active),
                  ]),
                ),
              )
            }
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-400 cricket-inline-action"
          >
            <Download size={15} /> Download category IDs
          </button>
          <div className="max-h-56 overflow-auto rounded-md border border-navy-700">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-navy-800 text-ink-400">
                <tr>
                  <th className="p-2">ID</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Type</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.id} className="border-t border-navy-700">
                    <td className="p-2 font-mono">{category.id}</td>
                    <td className="p-2">
                      {category.name}
                      {!category.is_active && (
                        <span className="block text-status-warning">Inactive</span>
                      )}
                    </td>
                    <td className="p-2 capitalize text-ink-400">{category.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {categories.length === 0 && (
              <p className="flex items-center gap-2 p-3 text-ink-400">
                <Table2 size={16} /> No categories available.
              </p>
            )}
          </div>
        </div>
      </details>
    </aside>
  )
}
