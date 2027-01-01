'use client'

import { useActionState, useState } from 'react'
import { requestAccess } from '@/features/contributor/actions'

export default function ApplicationForm() {
  const [error, submit, pending] = useActionState(requestAccess, '')
  // Retain the draft if validation fails or the session expires.
  const [draft, setDraft] = useState({ intro: '', interests: '', sample: '' })
  return (
    <form action={submit} className="account-form space-y-5">
      <label className="block font-semibold">
        About You
        <textarea
          name="intro"
          required
          minLength={10}
          maxLength={3000}
          rows={4}
          placeholder="Tell us about your cricket knowledge and writing experience."
          value={draft.intro}
          onChange={(e) => setDraft({ ...draft, intro: e.target.value })}
        />
      </label>
      <label className="block font-semibold">
        Topics of Interest (Optional)
        <input
          name="interests"
          maxLength={500}
          placeholder="Match analysis, IPL strategy, cricket history"
          value={draft.interests}
          onChange={(e) => setDraft({ ...draft, interests: e.target.value })}
        />
      </label>
      <label className="block font-semibold">
        Writing Sample (Optional)
        <textarea
          name="sample"
          maxLength={10000}
          rows={5}
          placeholder="Paste a short article or excerpt here."
          value={draft.sample}
          onChange={(e) => setDraft({ ...draft, sample: e.target.value })}
        />
      </label>
      {error && (
        <p role="alert" className="text-status-error">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white! disabled:opacity-60"
      >
        {pending ? 'Submitting application…' : 'Submit application'}
      </button>
    </form>
  )
}
