'use client'

import { useEffect, useRef, useState } from 'react'
import { BookOpen, Minus, Plus } from 'lucide-react'

export default function ReadingControls() {
  const marker = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLProgressElement>(null)
  const [size, setSize] = useState(1)
  const [focus, setFocus] = useState(false)
  const [sections, setSections] = useState<{id:string; title:string}[]>([])
  useEffect(() => {
    const article = marker.current?.closest('article')
    if (!article) return
    const body = article.querySelector('.reading-content')
    if (!body) return
    // Use the actual rendered headings so links match Markdown and embedded blocks.
    const headings = [...body.querySelectorAll<HTMLHeadingElement>('h2[id],h3[id],h4[id]')]
      .filter(h => h.id && h.textContent?.trim()).map(h => ({ id: h.id, title: h.textContent!.trim() }))
    if (headings.length >= 3 && !body.querySelector('nav[aria-label="Article Contents"]')) {
      const handle = requestAnimationFrame(() => setSections(headings))
      return () => cancelAnimationFrame(handle)
    }
  }, [])
  useEffect(() => {
    const article = marker.current?.closest('article')
    if (!article) return
    article.dataset.readingSize = String(size)
    article.dataset.readingFocus = String(focus)
    return () => { delete article.dataset.readingSize; delete article.dataset.readingFocus }
  }, [size, focus])
  useEffect(() => {
    const body = marker.current?.closest('article')?.querySelector('.reading-content')
    if (!body) return
    let frame = 0
    function update() {
      if (!body || !bar.current) return
      const r = body.getBoundingClientRect()
      const fraction = (window.innerHeight - r.top) / Math.max(1, r.height)
      bar.current.value = Math.min(100, Math.max(0, fraction * 100))
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule) }
  }, [])
  return <div ref={marker} className="reading-tools">
    <progress ref={bar} className="reading-progress" max={100} defaultValue={0} aria-label="Article reading progress"/>
    <div className="reading-control-row">
      <span className="text-sm font-semibold">Reading Options</span>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="swiss-outline" aria-label="Decrease article text size" disabled={size === 0} onClick={() => setSize(s => Math.max(0,s-1))}><Minus size={15}/> A</button>
        <button type="button" className="swiss-outline" aria-label="Increase article text size" disabled={size === 2} onClick={() => setSize(s => Math.min(2,s+1))}>A <Plus size={15}/></button>
        <button type="button" className="swiss-outline" aria-pressed={focus} onClick={() => setFocus(v => !v)}><BookOpen size={16}/> {focus ? 'Exit Reading Mode' : 'Reading Mode'}</button>
      </div>
    </div>
    {sections.length > 0 && <details className="reading-contents"><summary>Article Contents</summary><ol>{sections.map(h => <li key={h.id}><a href={'#'+encodeURIComponent(h.id)}>{h.title}</a></li>)}</ol></details>}
  </div>
}
