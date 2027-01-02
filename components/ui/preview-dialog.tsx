'use client'

import { useId, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  actions: ReactNode
}

// A centred popup built on the native <dialog> element: it traps focus, closes on Escape
// and returns focus to the trigger. It is rendered into <body> so parent layout cannot clip it.
export default function PreviewDialog({ open, onClose, title, eyebrow, children, actions }: Props) {
  const titleId = useId()
  if (!open) return null

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    // A click on the backdrop lands on the dialog itself, outside the inner body.
    if (event.target === event.currentTarget) event.currentTarget.close()
  }

  return createPortal(
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal()
      }}
      onClose={onClose}
      onClick={handleClick}
      aria-labelledby={titleId}
      className="preview-dialog"
    >
      <div className="preview-body">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-400">{eyebrow}</p>
        ) : null}
        <h2 id={titleId} className="mt-2 text-xl font-bold leading-7">
          {title}
        </h2>
        <div className="mt-3 text-sm leading-6 text-ink-400">{children}</div>
        <div className="mt-6 flex flex-wrap gap-3">{actions}</div>
      </div>
    </dialog>,
    document.body,
  )
}
