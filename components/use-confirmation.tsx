'use client'

import { useId, useRef, useState } from 'react'

// Native modal focus management and Escape handling, with action-specific copy.
// A dismissal always cancels the operation, including when the page unmounts.
export function useConfirmation() {
  const ref = useRef<HTMLDialogElement>(null)
  const resolve = useRef<((choice: boolean) => void) | null>(null)
  const id = useId()
  const [copy, setCopy] = useState({ title: '', message: '', label: '' })

  function ask(title: string, message: string, label: string) {
    const dialog = ref.current
    if (!dialog || resolve.current) return Promise.resolve(false)
    setCopy({ title, message, label })
    return new Promise<boolean>((done) => {
      resolve.current = done
      dialog.returnValue = ''
      dialog.showModal()
    })
  }

  const confirmation = (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={id + '-details'}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-navy-700 bg-navy-900 p-6 text-ink-100 shadow-xl backdrop:bg-black/60"
      onClose={(event) => {
        resolve.current?.(event.currentTarget.returnValue === 'accept')
        resolve.current = null
      }}
    >
      <h2 id={id} className="text-xl font-bold">
        {copy.title}
      </h2>
      <p id={id + '-details'} className="mt-2 text-ink-400">
        {copy.message}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          className="rounded-lg border border-navy-700 px-4 py-2"
          onClick={() => ref.current?.close()}
        >
          Cancel
        </button>
        <button
          type="button"
          className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white!"
          onClick={() => ref.current?.close('accept')}
        >
          {copy.label}
        </button>
      </div>
    </dialog>
  )
  return { ask, confirmation }
}
