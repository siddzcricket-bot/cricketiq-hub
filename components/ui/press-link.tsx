'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ComponentProps, MouseEvent } from 'react'

export type PressMotion = 'card' | 'button' | 'article' | 'game' | 'link'

type Props = Omit<ComponentProps<typeof Link>, 'href'> & {
  href: string
  motion?: PressMotion
}

// Total time from click to navigation; the animation for each motion fills this.
const PRESS_MS = 1000

// A link that plays a motion chosen for the element (card, button, article, game, link)
// and then navigates. Modified clicks and reduced-motion users navigate straight away.
export default function PressLink({
  href,
  motion = 'link',
  onClick,
  className = '',
  children,
  ...rest
}: Props) {
  const router = useRouter()

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
    if (event.defaultPrevented || modified) return

    event.preventDefault()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      router.push(href)
      return
    }

    event.currentTarget.classList.add('press-' + motion)
    document.documentElement.classList.add('route-leaving')
    window.setTimeout(() => router.push(href), PRESS_MS)
  }

  return (
    <Link href={href} onClick={handleClick} className={className} {...rest}>
      {children}
    </Link>
  )
}
