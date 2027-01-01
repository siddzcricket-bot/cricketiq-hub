'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, KeyRound, Mail, ArrowLeft, ShieldCheck, LoaderCircle } from 'lucide-react'
import { requestPasswordReset, resetPassword } from '@/features/auth/recovery-actions'

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {})
  const [email, setEmail] = useState('')
  return (
    <div className="mx-auto max-w-md rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-8">
      <div className="mb-4 inline-flex rounded-xl bg-blue-500/10 p-3 text-blue-400">
        <Mail size={26} aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold">Forgot Your Password?</h1>
      <p className="mt-2 text-sm text-ink-400">
        Enter the email address associated with your CricketIQ account.
      </p>
      <form action={action} className="mt-6 space-y-4">
        <label className="block text-sm font-medium" htmlFor="recovery-email">
          Email Address
        </label>
        <input
          id="recovery-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="auction-field w-full"
          placeholder="you@example.com"
        />
        {state.error && (
          <p
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-status-error"
          >
            {state.error}
          </p>
        )}
        {state.message && (
          <div
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-status-success"
          >
            <p className="font-bold">Check your email</p>
            <p className="mt-1">{state.message}</p>
          </div>
        )}
        <button type="submit" disabled={pending} className="auction-button auction-primary w-full">
          {pending ? (
            <>
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Sending…
            </>
          ) : state.message ? (
            'Send another reset link'
          ) : (
            'Send reset link'
          )}
        </button>
      </form>
      <p className="mt-4 text-xs text-ink-400">
        Open the link in the same browser where you requested it. For security, reset links can
        expire and can only be used once.
      </p>
      <Link
        href="/login"
        className="cricket-inline-action mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-400"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to Sign in
      </Link>
    </div>
  )
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, {})
  const [visible, setVisible] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const matching = password === confirmation
  return (
    <div className="mx-auto max-w-md rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-8">
      <div className="mb-4 inline-flex rounded-xl bg-blue-500/10 p-3 text-blue-400">
        <KeyRound size={26} aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold">Reset Your Password</h1>
      <div className="mt-3 flex items-center gap-2 text-sm text-status-success">
        <ShieldCheck size={18} aria-hidden="true" /> Recovery link verified
      </div>
      <p className="mt-2 text-sm text-ink-400">
        Choose a new password with at least eight characters. Use a unique password you do not use
        elsewhere.
      </p>
      <form action={action} className="mt-6 space-y-4">
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium">
            New Password
          </label>
          <div className="relative">
            <input
              className="auction-field w-full pr-12"
              id="new-password"
              name="password"
              type={visible ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              aria-label={visible ? 'Hide passwords' : 'Show passwords'}
              aria-pressed={visible}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:text-blue-400"
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium">
            Confirm New Password
          </label>
          <input
            className="auction-field w-full"
            id="confirm-password"
            name="confirmation"
            type={visible ? 'text' : 'password'}
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            aria-invalid={!!confirmation && !matching}
            aria-describedby="password-match"
          />
          <p
            id="password-match"
            className={
              'mt-1 text-xs ' + (confirmation && !matching ? 'text-status-error' : 'text-ink-400')
            }
          >
            {confirmation && !matching ? 'Passwords do not match.' : 'Re-enter your new password.'}
          </p>
        </div>
        {state.error && (
          <p
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-status-error"
          >
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending || password.length < 8 || !matching}
          className="auction-button auction-primary w-full"
        >
          {pending ? (
            <>
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Updating…
            </>
          ) : (
            'Reset password'
          )}
        </button>
      </form>
      <Link
        href="/forgot-password"
        className="mt-5 block text-sm text-blue-400 cricket-inline-action"
      >
        Request a new reset link
      </Link>
    </div>
  )
}
