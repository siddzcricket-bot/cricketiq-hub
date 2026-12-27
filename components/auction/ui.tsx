'use client'

import { useRef, useState, type ReactNode, type FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, LoaderCircle } from 'lucide-react'
import type { Player } from '@/features/rooms/auction'

export const field = 'auction-field'
export const button = 'auction-button'
export const primary = 'auction-button auction-primary'
export const danger = 'auction-button auction-danger'
export const success = 'auction-button auction-success'
export const panel = 'auction-panel'

export function Metric({
  label,
  value,
  detail,
  color = '',
}: {
  label: string
  value: ReactNode
  detail?: ReactNode
  color?: string
}) {
  return (
    <div className="rounded-xl border border-navy-700 bg-navy-950 p-3">
      <p className="text-xs font-medium text-ink-400">{label}</p>
      <p className={'mt-1 text-xl font-extrabold tabular-nums ' + color}>{value}</p>
      {detail && <p className="mt-1 text-xs text-ink-400">{detail}</p>}
    </div>
  )
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  const Icon = error ? AlertTriangle : CheckCircle2
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={
        'flex items-start gap-2 rounded-xl border p-3 text-sm ' +
        (error
          ? 'border-red-500/40 bg-red-500/10 text-status-error'
          : 'border-emerald-500/40 bg-emerald-500/10 text-status-success')
      }
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  )
}

// A native dialog handles focus trapping and Escape; the caller's actual
// mutation runs only after the administrator confirms the action.
export function ConfirmAction({
  label,
  title,
  description,
  reason = false,
  disabled = false,
  className = button,
  run,
}: {
  label: ReactNode
  title: string
  description: string
  reason?: boolean
  disabled?: boolean
  className?: string
  run: (reason: string) => Promise<boolean>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [value, setValue] = useState('')
  const [failed, setFailed] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending || (reason && value.trim().length < 3)) return
    setPending(true)
    setFailed(false)
    try {
      if (await run(value.trim())) ref.current?.close()
      else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => {
          setValue('')
          setFailed(false)
          ref.current?.showModal()
        }}
      >
        {label}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-navy-700 bg-navy-900 p-5 text-ink-100 shadow-2xl backdrop:bg-black/60"
        onCancel={(e) => {
          if (pending) e.preventDefault()
        }}
      >
        <form onSubmit={submit} className="space-y-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <p className="text-sm leading-relaxed text-ink-400">{description}</p>
          {reason && (
            <label className="block text-sm">
              Reason
              <textarea
                className={field + ' mt-1 block w-full'}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
                minLength={3}
                maxLength={300}
                rows={3}
              />
            </label>
          )}
          {failed && (
            <p role="alert" className="text-sm text-status-error">
              Action was not completed. Close this dialog to review the error, then try again.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className={button}
              disabled={pending}
              onClick={() => ref.current?.close()}
            >
              Cancel
            </button>
            <button
              className={className}
              type="submit"
              disabled={pending || (reason && value.trim().length < 3)}
            >
              {pending && <LoaderCircle size={16} className="animate-spin" />}Confirm
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}

export function PlayerAvatar({ player, size = 'h-20 w-20' }: { player: Player; size?: string }) {
  const role = player.role?.toLowerCase() ?? ''
  const [failedUrl, setFailedUrl] = useState('')
  const imageUrl = player.photo_url ?? ''
  if (/^https:\/\//i.test(imageUrl) && failedUrl !== imageUrl) {
    // Optional user-provided player image. Role artwork remains the fallback.
    return (
      // Custom auction images can come from arbitrary HTTPS hosts.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={player.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedUrl(imageUrl)}
        className={size + ' shrink-0 rounded-2xl border border-navy-700 object-cover'}
      />
    )
  }
  // Local role-specific vector placeholder, no external player image required.
  return (
    <svg
      viewBox="0 0 100 100"
      className={size + ' shrink-0 rounded-2xl border border-navy-700 bg-navy-800'}
      role="img"
      aria-label={player.role || 'Cricketer'}
    >
      <circle cx="50" cy="27" r="14" fill="#94a3b8" />
      <path
        d="M23 89V63Q23 44 50 44Q77 44 77 63V89Z"
        fill={
          role === 'bowler'
            ? '#2563eb'
            : role.includes('keeper')
              ? '#0d9488'
              : role.includes('all-rounder')
                ? '#7c3aed'
                : '#ea580c'
        }
      />
      {role === 'bowler' ? (
        <circle cx="77" cy="49" r="10" fill="#ef4444" stroke="#fecaca" strokeWidth="2" />
      ) : role.includes('keeper') ? (
        <path d="M13 54h23v24H13zM64 54h23v24H64z" fill="#e2e8f0" />
      ) : (
        <path d="M74 17l10 6-29 61-11-6z" fill="#eab676" />
      )}
    </svg>
  )
}

export function TeamMark({ name, color, logo }: { name: string; color?: string; logo?: string }) {
  const [failedUrl, setFailedUrl] = useState('')
  if (logo && /^https:\/\//i.test(logo) && failedUrl !== logo) {
    return (
      // Custom auction images can come from arbitrary HTTPS hosts.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt={name + ' logo'}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedUrl(logo)}
        className="h-9 w-9 shrink-0 rounded-lg border border-navy-700 object-contain bg-white"
      />
    )
  }
  const safe = color && /^#[0-9a-f]{6}$/i.test(color) ? color : '#2563eb'
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: safe }}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white shadow-inner"
    >
      {name
        .split(/\s+/)
        .map((x) => x[0])
        .join('')
        .slice(0, 3)
        .toUpperCase() || 'T'}
    </span>
  )
}
