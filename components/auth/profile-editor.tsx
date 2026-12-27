'use client'

import { useActionState } from 'react'
import { saveProfile, requestEmailChange } from '@/features/auth/profile-actions'
import ProfileFields, { RequiredMark, type ProfileDetails } from './profile-fields'
import type { AuthState } from '@/features/auth/actions'

function FormFeedback({ state }: { state: AuthState }) {
  return (
    <>
      {state.error && (
        <p role="alert" className="text-sm text-status-error">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="text-sm text-status-success">
          {state.message}
        </p>
      )}
    </>
  )
}

export function ProfileEditor({ initial }: { initial: ProfileDetails }) {
  const [state, action, pending] = useActionState(saveProfile, {})
  return (
    <form action={action} className="account-form space-y-4">
      <p className="text-sm text-ink-400">
        <RequiredMark /> Required fields
      </p>
      <ProfileFields initial={initial} />
      <FormFeedback state={state} />
      <button disabled={pending} className="auction-button auction-primary" type="submit">
        {pending ? 'Saving your details…' : 'Save personal details'}
      </button>
    </form>
  )
}

export function EmailChangeForm() {
  const [state, action, pending] = useActionState(requestEmailChange, {})
  return (
    <details className="rounded-xl border border-navy-700 bg-navy-900 p-6">
      <summary className="cursor-pointer font-semibold text-blue-400">
        Request an email change
      </summary>
      <form action={action} className="account-form mt-4 space-y-4">
        <p className="text-sm text-ink-400">
          Confirm your password and follow the verification links sent to your inboxes. Your sign-in
          email stays the same until confirmation is complete.
        </p>
        <label className="block text-sm font-semibold">
          New email address
          <RequiredMark />
          <input name="new_email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <label className="block text-sm font-semibold">
          Confirm new email address
          <RequiredMark />
          <input name="confirm_email" type="email" autoComplete="off" required maxLength={254} />
        </label>
        <label className="block text-sm font-semibold">
          Current password
          <RequiredMark />
          <input name="current_password" type="password" autoComplete="current-password" required />
        </label>
        <FormFeedback state={state} />
        <button className="auction-button auction-primary" type="submit" disabled={pending}>
          {pending ? 'Requesting confirmation…' : 'Send confirmation links'}
        </button>
      </form>
    </details>
  )
}
