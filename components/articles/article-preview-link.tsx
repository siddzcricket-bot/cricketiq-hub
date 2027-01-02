'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import PreviewDialog from '@/components/ui/preview-dialog'

type Props = {
  href: string
  title: string
  category: string
  summary: string
  author: string
  date: string
  readMinutes: number
}

// Article title that opens a short preview popup; "Open article" goes to the full page.
export default function ArticlePreviewLink({ href, title, category, summary, author, date, readMinutes }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-left">
        {title}{' '}
        <ArrowUpRight size={15} className="inline text-orange-400" aria-hidden="true" />
      </button>
      <PreviewDialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        eyebrow={category}
        actions={
          <>
            <Link href={href} className="btn-primary">
              Open article
            </Link>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
              Close
            </button>
          </>
        }
      >
        <p>{summary}</p>
        <p className="mt-3 text-xs">
          {author} · {date} · {readMinutes} min read
        </p>
      </PreviewDialog>
    </>
  )
}
