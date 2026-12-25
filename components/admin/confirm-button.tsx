'use client'

import { useId, useRef } from 'react'
import { useFormStatus } from 'react-dom'

type Props = {
  message: string
  title?: string
  confirmLabel?: string
  pendingLabel?: string
  className?: string
  children: React.ReactNode
}

// A button that opens an in-page confirmation dialog before submitting its form.
// Place it inside a <form action={...}>. The dialog only appears on this site, never as a browser popup.
export default function ConfirmButton({
  message,
  title = 'Please confirm',
  confirmLabel = 'Delete',
  pendingLabel = 'Working…',
  className,
  children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { pending } = useFormStatus()
  const titleId = useId()
  const textId = useId()

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => dialogRef.current?.showModal()}
        className={`${className ?? ''} disabled:opacity-60`}
      >
        {pending ? pendingLabel : children}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={textId}
        // Clicking the dark area outside the box closes the dialog.
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current.close()
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-navy-700 bg-navy-900 p-0 text-ink-100 shadow-xl backdrop:bg-black/60"
      >
        <div className="p-6">
          <h2 id={titleId} className="text-lg font-bold">{title}</h2>
          <p id={textId} className="mt-2 text-sm text-ink-400">{message}</p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-md border border-navy-700 px-4 py-2 text-sm font-semibold transition hover:bg-navy-800"
            >
              Cancel
            </button>
            {/* Closing the dialog here does not stop the form from submitting. */}
            <button
              type="submit"
              onClick={() => dialogRef.current?.close()}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}