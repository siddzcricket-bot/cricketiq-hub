'use client'

import { useId, useMemo, useState } from 'react'
import { CheckCircle2, AlertCircle, Calculator } from 'lucide-react'
import { calculateSeoScore, type SeoScoreInput } from '@/features/articles/seo-score'

type Props = Omit<SeoScoreInput, 'focusKeyword' | 'exactKeyword'>

const field =
  'w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-ink-100 outline-none focus:border-blue-500'

export default function SeoScoreCalculator({
  title,
  description,
  slug,
  markdown,
  coverImage,
}: Props) {
  const id = useId()
  const [focusKeyword, setFocusKeyword] = useState('')
  const [exactKeyword, setExactKeyword] = useState('')
  const [started, setStarted] = useState(false)
  // Once requested, the checklist updates with edits to the same draft.
  // Do not scan article text while the writer has not opened the calculation.
  const result = useMemo(
    () =>
      started
        ? calculateSeoScore({
            title,
            description,
            slug,
            markdown,
            coverImage,
            focusKeyword,
            exactKeyword,
          })
        : null,
    [started, focusKeyword, exactKeyword, title, description, slug, markdown, coverImage],
  )
  const color = !result
    ? ''
    : result.score >= 80
      ? 'text-green-400'
      : result.score >= 50
        ? 'text-amber-400'
        : 'text-red-400'
  return (
    <section className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-4">
      <div className="flex items-center gap-2">
        <Calculator size={19} className="text-orange-500" />
        <h3 className="text-lg font-bold">SEO score calculator</h3>
      </div>
      <p className="text-xs text-ink-400">
        Review this draft against CricketIQ editorial SEO checks. Keywords are used only for this
        calculation and are not saved or published as meta keywords.
      </p>
      <div className="space-y-1">
        <label htmlFor={id + '-focus'} className="block text-sm font-medium">
          Focus keyword <span className="text-red-400">*</span>
        </label>
        <input
          id={id + '-focus'}
          className={field}
          value={focusKeyword}
          maxLength={120}
          placeholder="e.g. IPL auction strategy"
          onChange={(e) => setFocusKeyword(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={id + '-exact'} className="block text-sm font-medium">
          Exact keyword (optional)
        </label>
        <input
          id={id + '-exact'}
          className={field}
          value={exactKeyword}
          maxLength={120}
          placeholder="e.g. IPL 2027 auction"
          onChange={(e) => setExactKeyword(e.target.value)}
        />
        <p className="text-xs text-ink-400">
          Checks a second exact phrase in your article without changing the score.
        </p>
      </div>
      <button
        type="button"
        disabled={!/[\p{L}\p{N}]/u.test(focusKeyword)}
        onClick={() => setStarted(true)}
        className="w-full rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Calculate score
      </button>
      {result && (
        <div className="space-y-3">
          <div className="rounded-lg border border-navy-700 bg-navy-950 p-3" aria-live="polite">
            <div className="flex items-end justify-between gap-2">
              <strong className={'text-3xl tabular-nums ' + color}>
                {result.score}
                <span className="text-base text-ink-400">/100</span>
              </strong>
              <span className={'text-sm font-semibold ' + color}>
                {result.score >= 80
                  ? 'Strong'
                  : result.score >= 50
                    ? 'Needs improvement'
                    : 'Needs attention'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Editorial SEO score"
              aria-valuenow={result.score}
              aria-valuemax={100}
              aria-valuemin={0}
              className="mt-3 h-2 overflow-hidden rounded-full bg-navy-700"
            >
              <div
                className={
                  result.score >= 80
                    ? 'h-full bg-green-500'
                    : result.score >= 50
                      ? 'h-full bg-amber-500'
                      : 'h-full bg-red-500'
                }
                style={{ width: result.score + '%' }}
              />
            </div>
            <p className="mt-3 text-xs text-ink-400">
              {result.wordCount} words · Focus phrase: {result.keywordUses} occurrence
              {result.keywordUses === 1 ? '' : 's'}
            </p>
            {result.exactProvided && (
              <p className="mt-1 text-xs text-ink-400">
                Exact phrase: {result.exactUses} occurrence{result.exactUses === 1 ? '' : 's'}
              </p>
            )}
            {result.missingAlt > 0 && (
              <p className="mt-1 text-xs text-amber-400">
                {result.missingAlt} inline image(s) need alternative text.
              </p>
            )}
          </div>
          <ul className="space-y-2">
            {result.checks.map((check) => (
              <li
                key={check.label}
                className="flex items-start gap-2 rounded-md border border-navy-700 p-2"
              >
                {check.passed ? (
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-green-400" />
                ) : (
                  <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold">{check.label}</p>
                  {!check.passed && <p className="mt-1 text-xs text-ink-400">{check.detail}</p>}
                </div>
                <span className="shrink-0 text-xs tabular-nums text-ink-400">
                  {check.passed ? check.weight : 0}/{check.weight}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-400">
            This is an editorial checklist, not a Google ranking score. Write naturally and avoid
            repeating keywords unnecessarily.
          </p>
        </div>
      )}
    </section>
  )
}
