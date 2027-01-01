'use client'
import { useEffect, useState } from 'react'
import { Bookmark } from 'lucide-react'
import { createBrowserSupabase } from '@/lib/supabase/browser'
import { bookmarkArticle } from '@/features/contributor/actions'
import { button } from '@/components/auction/ui'
export default function ArticleEngagement({ id }: { id: string }) {
  const [saved, setSaved] = useState(false)
  const [signed, setSigned] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    try {
      const s = createBrowserSupabase()
      void s.auth.getUser().then(async ({ data }) => {
        if (!active || !data.user) return
        setSigned(true)
        const { data: row } = await s
          .from('article_bookmarks')
          .select('article_id')
          .eq('article_id', id)
          .maybeSingle()
        if (active) setSaved(!!row)
      })
    } catch {}
    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible')
        void fetch('/api/articles/view', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
          keepalive: true,
        }).catch(() => {})
    }, 1800)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [id])
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {signed ? (
        <button
          className={button}
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await bookmarkArticle(id, !saved)
              setSaved(!saved)
              setMessage(saved ? 'Bookmark removed' : 'Article saved')
            } catch (e) {
              setMessage(String(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />{' '}
          {saved ? 'Saved' : 'Bookmark'}
        </button>
      ) : (
        <a className={button} href="/login?next=/bookmarks">
          <Bookmark size={16} /> Sign in to save
        </a>
      )}
      {message && (
        <span role="status" className="text-sm text-ink-400">
          {message}
        </span>
      )}
    </div>
  )
}
