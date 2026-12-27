'use client'

import { useEffect, useRef, useState } from 'react'
import type { SocialPost } from '@/features/articles/social-embeds'

export default function SocialPostEmbed({ post }: { post: SocialPost }) {
  const [loaded, setLoaded] = useState(false)
  const [height, setHeight] = useState(440)
  const frame = useRef<HTMLIFrameElement>(null)
  const x = post.platform === 'X'
  // The official X widget runs only in an opaque-origin iframe, never in
  // CricketIQ's document. Resize messages must come from this particular frame.
  useEffect(() => {
    if (!loaded || !x) return
    const receive = (event: MessageEvent) => {
      if (
        event.source !== frame.current?.contentWindow ||
        event.data?.type !== 'cricketiq-post-height'
      )
        return
      const next = Number(event.data.height)
      if (Number.isFinite(next)) setHeight(Math.min(1600, Math.max(180, next)))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [loaded, x])
  const safeUrl = post.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const xDocument = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:14px system-ui}blockquote{margin:8px}</style></head><body><blockquote class="twitter-tweet" data-dnt="true"><a href="${safeUrl}">View post on X</a></blockquote><script async src="https://platform.twitter.com/widgets.js"></script><script>new ResizeObserver(()=>parent.postMessage({type:'cricketiq-post-height',height:document.body.scrollHeight},'*')).observe(document.body)</script></body></html>`
  const facebookUrl =
    'https://www.facebook.com/plugins/post.php?' +
    new URLSearchParams({ href: post.url, show_text: 'true', width: '500' })
  return (
    <figure className="mx-auto my-6 max-w-lg rounded-xl border border-navy-700 bg-navy-900 p-3 text-sm">
      {!loaded && (
        <div className="space-y-3 p-4 text-center">
          <p className="font-semibold">Embedded {post.platform} post</p>
          <p className="text-ink-400">
            Loading a post connects to {post.platform} and may share browser information.
          </p>
          <button
            type="button"
            onClick={() => setLoaded(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
          >
            Show post
          </button>
        </div>
      )}
      {loaded && (
        <iframe
          ref={frame}
          title={post.platform + ' post'}
          srcDoc={x ? xDocument : undefined}
          src={x ? undefined : facebookUrl}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          className="w-full rounded-lg border-0 bg-white"
          style={{ height: x ? height : 540 }}
        />
      )}
      <figcaption className="flex justify-between gap-2 p-2">
        <a href={post.url} target="_blank" rel="noopener noreferrer" className="text-blue-400">
          Open original post on {post.platform}
        </a>
        {loaded && (
          <button type="button" onClick={() => setLoaded(false)} className="text-ink-400">
            Hide
          </button>
        )}
      </figcaption>
    </figure>
  )
}
