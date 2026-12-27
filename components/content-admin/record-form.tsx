'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import { saveContent } from '@/features/content-admin/actions'
import {
  base,
  HINT_DIFFICULTIES,
  HINT_ROLES,
  HISTORY_CATEGORIES,
  hintWarnings,
  inputRecord,
  type CmsRow,
  type Kind,
} from '@/features/content-admin/model'
import { field, button, primary, panel, Notice } from '@/components/auction/ui'

export default function RecordForm({
  kind,
  record,
  countries,
  eras,
  initial,
}: {
  kind: Kind
  record?: CmsRow
  countries: string[]
  eras: string[]
  initial?: { title: string; country: string; era: string; role: string }
}) {
  const [state, action, pending] = useActionState(saveContent.bind(null, kind), {})
  const [title, setTitle] = useState(record?.title ?? initial?.title ?? '')
  const [content, setContent] = useState(record?.content ?? '')
  const [country, setCountry] = useState(record?.country ?? initial?.country ?? '')
  const [role, setRole] = useState(record?.role ?? initial?.role ?? 'Other')
  const warnings =
    kind === 'guess' ? hintWarnings(inputRecord(kind, { title, content, country, role })) : []
  return (
    <form action={action} className={panel + ' grid gap-4 md:grid-cols-2'}>
      {record && <input type="hidden" name="id" value={record.id} />}
      <label className="md:col-span-2">
        {' '}
        {kind === 'guess' ? 'Player name' : 'Event title'}{' '}
        <input
          className={field + ' mt-1 block w-full'}
          name="title"
          required
          maxLength={kind === 'guess' ? 150 : 250}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {kind === 'guess' ? (
        <>
          <label>
            Country
            <input
              className={field + ' mt-1 block w-full'}
              list="cms-countries"
              name="country"
              required
              maxLength={80}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
            <datalist id="cms-countries">
              {countries.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label>
            Era
            <input
              className={field + ' mt-1 block w-full'}
              name="era"
              list="cms-eras"
              defaultValue={state.values?.era ?? record?.era ?? initial?.era ?? 'Modern'}
              required
              maxLength={80}
            />
            <datalist id="cms-eras">
              {[...new Set(['Classic', 'Modern', ...eras])].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label>
            Internal playing role
            <select
              className={field + ' mt-1 block w-full'}
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {[...new Set([...HINT_ROLES, role])].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Hint difficulty
            <select
              className={field + ' mt-1 block w-full'}
              name="difficulty"
              defaultValue={state.values?.difficulty ?? record?.difficulty ?? 'Medium'}
            >
              {HINT_DIFFICULTIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <label>
            Historical event date
            <input
              className={field + ' mt-1 block w-full'}
              type="date"
              name="event_date"
              required
              defaultValue={state.values?.event_date ?? record?.event_date ?? ''}
            />
          </label>
          <label>
            Category
            <select
              className={field + ' mt-1 block w-full'}
              name="category"
              defaultValue={state.values?.category ?? record?.category ?? 'History'}
            >
              {HISTORY_CATEGORIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="md:col-span-2">
        {kind === 'guess' ? 'Hint' : 'Description'}
        <textarea
          className={field + ' mt-1 block w-full'}
          name="content"
          rows={4}
          required={kind === 'guess'}
          maxLength={kind === 'guess' ? 1000 : 10000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
      </label>
      {kind === 'guess' ? (
        <label className="md:col-span-2">
          Optional answer explanation
          <textarea
            className={field + ' mt-1 block w-full'}
            name="explanation"
            rows={3}
            maxLength={3000}
            defaultValue={state.values?.explanation ?? record?.explanation ?? ''}
          />
        </label>
      ) : (
        <label>
          Image URL
          <input
            className={field + ' mt-1 block w-full'}
            type="url"
            name="image_url"
            defaultValue={state.values?.image_url ?? record?.image_url ?? ''}
          />
        </label>
      )}
      <label>
        Source URL
        <input
          className={field + ' mt-1 block w-full'}
          type="url"
          name="source_url"
          defaultValue={state.values?.source_url ?? record?.source_url ?? ''}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="is_published"
          defaultChecked={
            state.values ? state.values.is_published === 'on' : (record?.is_published ?? false)
          }
        />{' '}
        Published
      </label>
      {kind === 'guess' && (
        <div className="rounded-xl bg-navy-950 border border-navy-700 p-4 md:col-span-2">
          <p className="text-sm text-ink-400">Game preview</p>
          <b>Who am I?</b>
          <p className="mt-2">{content || 'Enter a hint above.'}</p>
          <p className="mt-2 text-sm text-status-success">Answer: {title || 'Player name'}</p>
          {warnings.map((w) => (
            <p key={w} className="text-sm text-status-warning">
              {w}
            </p>
          ))}
          <p className="mt-2 text-xs text-ink-400">
            Each player needs three active published hints for a full question. Changing a clue’s
            classification affects only this clue.
          </p>
        </div>
      )}
      {state.error && (
        <div className="md:col-span-2">
          <Notice error>{state.error}</Notice>
        </div>
      )}
      <div className="md:col-span-2 flex gap-2">
        <button disabled={pending} className={primary}>
          {pending ? 'Saving…' : record ? 'Save changes' : 'Create record'}
        </button>
        <Link className={button} href={base(kind)}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
