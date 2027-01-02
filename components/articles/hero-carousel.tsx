'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
export type HeroSlide = {
  label: string
  title: string
  summary: string
  meta: string
  href: string
  image?: string | null
}
export default function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  // Keep the same slide count and initial markup during hydration.
  const [hub, setHub] = useState(false)
  useEffect(() => {
    if (navigator.userAgent.includes('CricketIQHub/')) setHub(true)
  }, [])
  if (hub)
    slides = slides.map((slide) =>
      slide.href === '/games/auction'
        ? {
            label: 'Tournament Manager',
            title: 'Organise your own league',
            summary: 'Plan fixtures, record results and follow the points table.',
            meta: 'Explore Tournaments',
            href: '/tournaments',
          }
        : slide,
    )
  const [index, setIndex] = useState(0)
  const [hover, setHover] = useState(false)
  const [paused, setPaused] = useState(false)
  const touch = useRef<number | null>(null)
  const hasImage = Boolean(slides[index]?.image)
  useEffect(() => {
    if (
      hover ||
      paused ||
      slides.length < 2 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const interval = setInterval(() => setIndex((x) => (x + 1) % slides.length), 6000)
    return () => clearInterval(interval)
  }, [hover, paused, slides.length])
  return (
    <div
      aria-roledescription="carousel"
      aria-label="Featured Cricket Highlights"
      className="home-featured-carousel group relative min-w-0 overflow-hidden rounded-2xl border border-navy-700 bg-gradient-to-br from-navy-800 to-navy-900 lg:col-span-3"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHover(false)
      }}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (touch.current !== null) {
          const delta = e.changedTouches[0].clientX - touch.current
          if (Math.abs(delta) > 50)
            setIndex((x) => (x + (delta < 0 ? 1 : -1) + slides.length) % slides.length)
          touch.current = null
        }
      }}
    >
      <div
        className="home-featured-track flex h-full transition-transform duration-500 motion-reduce:transition-none"
        style={{ transform: 'translateX(-' + index * 100 + '%)' }}
      >
        {slides.map((slide, i) => (
          <Link
            key={i}
            href={slide.href}
            tabIndex={i === index ? 0 : -1}
            aria-hidden={i !== index}
            className={
              'relative isolate flex w-full min-w-0 shrink-0 flex-col justify-end px-6 pb-14 pt-8 sm:px-8 ' +
              (slide.image ? 'premium-slide text-white' : '')
            }
          >
            {slide.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="premium-slide-image"
                src={slide.image}
                alt=""
                loading={i === 0 ? 'eager' : 'lazy'}
              />
            )}
            <span
              className={
                'w-fit rounded-full px-3 py-1 text-xs font-semibold ' +
                (slide.image ? 'premium-slide-label' : 'bg-blue-500/20 text-blue-400')
              }
            >
              {slide.label}
            </span>
            <h2 className="mt-4 line-clamp-3 text-2xl font-bold leading-snug sm:text-3xl">
              {slide.title}
            </h2>
            <p className={'mt-3 line-clamp-3 ' + (slide.image ? 'text-white/85' : 'text-ink-400')}>
              {slide.summary}
            </p>
            <p
              className={
                'mt-5 line-clamp-1 text-sm ' + (slide.image ? 'text-white/75' : 'text-ink-400')
              }
            >
              {slide.meta}
            </p>
          </Link>
        ))}
      </div>
      <button
        type="button"
        aria-label="Previous Highlight"
        className={
          'absolute left-1 top-1/2 -translate-y-1/2 rounded-full p-1.5 opacity-60 hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ' +
          (hasImage ? 'bg-black/45 text-white' : 'bg-navy-900/90')
        }
        onClick={() => setIndex((x) => (x - 1 + slides.length) % slides.length)}
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        aria-label="Next Highlight"
        className={
          'absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-1.5 opacity-60 hover:opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ' +
          (hasImage ? 'bg-black/45 text-white' : 'bg-navy-900/90')
        }
        onClick={() => setIndex((x) => (x + 1) % slides.length)}
      >
        <ChevronRight size={20} />
      </button>
      <div className="absolute bottom-2 left-0 right-0 flex items-center justify-center gap-2">
        {slides.map((_, i) => (
          <button
            type="button"
            key={i}
            aria-label={'Show highlight ' + (i + 1)}
            aria-current={i === index}
            className={
              'h-2.5 rounded-full transition-all ' +
              (i === index
                ? 'w-6 bg-blue-500'
                : hasImage
                  ? 'w-2.5 bg-white/50'
                  : 'w-2.5 bg-ink-400/60')
            }
            onClick={() => setIndex(i)}
          />
        ))}
        <button
          type="button"
          aria-label={paused ? 'Play carousel' : 'Pause carousel'}
          onClick={() => setPaused((x) => !x)}
          className={'ml-2 rounded p-1 ' + (hasImage ? 'text-white' : 'text-ink-400')}
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      </div>
    </div>
  )
}
