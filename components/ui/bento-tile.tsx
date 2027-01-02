'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import PressLink from '@/components/ui/press-link'
import PreviewDialog from '@/components/ui/preview-dialog'

type Props = {
  href: string
  name: string
  desc: string
  game: boolean
  className: string
  children: ReactNode
}

// Game tiles open a popup first; other tiles navigate with a short card motion.
export default function BentoTile({ href, name, desc, game, className, children }: Props) {
  const [open, setOpen] = useState(false)

  if (!game) {
    return (
      <PressLink href={href} motion="card" className={className}>
        {children}
      </PressLink>
    )
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className + ' text-left'}>
        {children}
      </button>
      <PreviewDialog
        open={open}
        onClose={() => setOpen(false)}
        title={name}
        eyebrow="Game"
        actions={
          <>
            <Link href={href} className="btn-primary">
              Play
            </Link>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
              Close
            </button>
          </>
        }
      >
        <p>{desc}</p>
      </PreviewDialog>
    </>
  )
}
