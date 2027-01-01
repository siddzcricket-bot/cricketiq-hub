'use client'

import { useId, useRef, useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

type Props = {
  message: string
  title?: string
  confirmLabel?: string
  pendingLabel?: string
  className?: string
  children: ReactNode
  name?: string
  value?: string
  disabled?: boolean
  confirmText?: string
}

// In-page confirmation shared by admin forms. Preserve the originating submit
// button's name/value for multi-action forms and optional typed confirmation.
export default function ConfirmButton({
  message,
  title,
  confirmLabel,
  pendingLabel = 'Applying changes…',
  className,
  children,
  name,
  value,
  disabled = false,
  confirmText,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { pending } = useFormStatus()
  const titleId = useId()
  const textId = useId()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const blocked = disabled || pending
  const label = confirmLabel ?? (name ? 'Confirm' : 'Delete')
  return (
    <>
      <button
        type="button"
        disabled={blocked}
        className={className}
        onClick={() => {
          setTyped('')
          setOpen(true)
          ref.current?.showModal()
        }}
      >
        {pending ? pendingLabel : children}
      </button>

      <dialog
        ref={ref}
        aria-labelledby={titleId}
        aria-describedby={textId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === ref.current) ref.current?.close()
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-navy-700 bg-navy-900 p-0 text-ink-100 shadow-xl backdrop:bg-black/60"
      >
        <div className="space-y-4 p-6">
          <h2 id={titleId} className="text-lg font-bold">
            {title ?? (typeof children === 'string' ? children : 'Review changes')}
          </h2>
          <p id={textId} className="text-sm leading-relaxed text-ink-400">
            {message}
          </p>
          {confirmText && (
            <label className="block text-sm">
              Type <strong>{confirmText}</strong> To Continue
              <input
                autoComplete="off"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault()
                }}
                className="mt-1 block w-full rounded-lg border border-navy-700 bg-navy-950 p-2"
              />
            </label>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" className="auction-button" onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <button
              type="submit"
              name={name}
              value={value}
              className={
                confirmText || label === 'Delete'
                  ? 'auction-button auction-danger'
                  : 'auction-button auction-primary'
              }
              disabled={blocked || !open || (!!confirmText && typed !== confirmText)}
              onClick={() => setTimeout(() => ref.current?.close(), 0)}
            >
              {label}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
