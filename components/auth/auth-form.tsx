'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { profileFields } from '@/features/auth/profile'
import type { AuthState } from '@/features/auth/actions'

type Props = {
  action: (state: AuthState, formData: FormData) => Promise<AuthState>
  submitLabel: string
  switchHref: string
  switchText: string
  newPassword?: boolean
  returnTo?: string
}

export default function AuthForm({
  action,
  submitLabel,
  switchHref,
  switchText,
  newPassword = false,
  returnTo = '/',
}: Props) {
  const [state, formAction, pending] = useActionState(action, {})

  return (
    <div className={'mx-auto rounded-xl border border-navy-700 bg-navy-900 p-6 ' + (newPassword ? 'max-w-xl' : 'max-w-sm')}>
      <form action={formAction} className="account-form space-y-4">
        <input type="hidden" name="returnTo" value={returnTo}/>
        {newPassword && (
          <div className="grid gap-4 sm:grid-cols-2">
            {profileFields.map(([name, label, autoComplete]) => (
              <label key={name} className="text-sm font-semibold">
                {label}{name === 'phone_number' && ' (optional)'}
                <input name={name} autoComplete={autoComplete} required={name !== 'phone_number'}
                  type={name === 'phone_number' ? 'tel' : 'text'}
                  maxLength={name === 'phone_number' ? 24 : 80} />
              </label>
            ))}
          </div>
        )}
        <div>
          <label htmlFor="email" className="mb-1 block text-sm text-ink-400">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-sm text-ink-400">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={newPassword ? 'new-password' : 'current-password'}
            className="w-full rounded-md border border-navy-700 bg-navy-950 px-3 py-2 outline-none focus:border-blue-500"
          />
          {newPassword && <p className="mt-1 text-sm text-ink-400">Use at least 8 characters.</p>}
          {!newPassword && (
            <Link href="/forgot-password" className="cricket-inline-action mt-2 block text-right text-sm text-blue-400">
              Forgot password?
            </Link>
          )}
        </div>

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

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-orange-500 px-4 py-2 font-semibold text-white transition hover:bg-orange-400 disabled:opacity-60"
        >
          {pending ? (newPassword ? 'Creating account…' : 'Signing in…') : submitLabel}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-ink-400">
        <Link href={switchHref} className="text-blue-400 hover:text-blue-300">
          {switchText}
        </Link>
      </p>
    </div>
  )
}
