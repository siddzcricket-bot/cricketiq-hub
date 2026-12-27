'use client'

import { useState } from 'react'
import { Copy, Share2 } from 'lucide-react'
import { SITE_URL } from '@/lib/site'
const linkClass = 'auction-button'
export default function ShareLinks({ title, slug }: { title: string; slug: string }) {
  const [copied, setCopied] = useState(false)
  const canonical = SITE_URL + '/articles/' + slug
  const url = encodeURIComponent(canonical)
  const text = encodeURIComponent(title)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1 text-sm text-ink-400">
        <Share2 size={15} /> Share:
      </span>
      <a
        href={'https://wa.me/?text=' + text + '%20' + url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        WhatsApp
      </a>
      <a
        href={'https://twitter.com/intent/tweet?text=' + text + '&url=' + url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        X
      </a>
      <a
        href={'https://www.facebook.com/sharer/sharer.php?u=' + url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Facebook
      </a>
      <button
        type="button"
        className={linkClass}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(canonical)
            setCopied(true)
          } catch {
            setCopied(false)
          }
        }}
      >
        <Copy size={15} /> {copied ? 'Link copied' : 'Copy link'}
      </button>
    </div>
  )
}
