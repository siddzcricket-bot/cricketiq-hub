'use client'

import { useEffect, useRef, useState } from 'react'
import type { SocialPost } from '@/features/articles/social-embeds'

export default function SocialPostEmbed({ post }: { post: SocialPost }) {
  const [loaded, setLoaded] = useState(false)
  const [height, setHeight] = useState(440)
  const frame = useRef<HTMLIFrameElement>(null)
  const x = post.platform === 'X'
  const provider = post.platform === 'Embed' ? post.provider : post.platform
  const video = post.platform === 'Embed' && post.layout === 'video'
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
  const source =
    post.platform === 'Facebook'
      ? facebookUrl
      : post.platform === 'Instagram'
        ? post.url + 'embed/'
        : post.url
  const original =
    post.platform === 'Embed' && provider === 'YouTube'
      ? 'https://www.youtube.com/watch?v=' + post.url.split('/').at(-1)
      : post.platform === 'Embed' && provider === 'Vimeo'
        ? 'https://vimeo.com/' + post.url.split('/').at(-1)
        : post.url
  return (
    <figure
      className={
        'mx-auto my-6 rounded-xl border border-navy-700 bg-navy-900 p-3 text-sm ' +
        (post.platform === 'Embed' ? 'max-w-3xl' : 'max-w-lg')
      }
    >
      {!loaded && (
        <div className="space-y-3 p-4 text-center">
          <p className="font-semibold">Embedded {provider} content</p>
          <p className="text-ink-400">
            Loading this content connects to {provider} and may share browser information.
          </p>
          <button
            type="button"
            onClick={() => setLoaded(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
          >
            Show {post.platform === 'Embed' ? 'embed' : 'post'}
          </button>
        </div>
      )}
      {loaded && (
        <iframe
          ref={frame}
          title={provider + ' embedded content'}
          srcDoc={x ? xDocument : undefined}
          src={x ? undefined : source}
          // The X srcdoc must remain opaque-origin. Approved external player origins
          // may use their own cookies/storage, but cannot access CricketIQ's origin.
          sandbox={
            x
              ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox'
              : 'allow-scripts allow-same-origin allow-presentation'
          }
          allow={video ? 'fullscreen; encrypted-media; picture-in-picture' : undefined}
          allowFullScreen={video}
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          className="w-full rounded-lg border-0 bg-white"
          style={
            video
              ? { aspectRatio: '16 / 9', minHeight: 200 }
              : { height: x ? height : post.platform === 'Instagram' ? 650 : 540 }
          }
        />
      )}
      <figcaption className="flex justify-between gap-2 p-2">
        <a href={original} target="_blank" rel="noopener noreferrer" className="text-blue-400">
          Open on {provider}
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
