'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ComponentProps, MouseEvent } from 'react'

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: string }

// A link that gives a short press animation before navigating.
// Modified clicks (new tab, etc.) and reduced-motion users navigate straight away.
export default function PressLink({ href, onClick, className = '', children, ...rest }: Props) {
  const router = useRouter()

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
    if (event.defaultPrevented || modified) return

    event.preventDefault()
    const target = event.currentTarget
    target.classList.add('press-pop')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => router.push(href), reduce ? 0 : 220)
  }

  return (
    <Link href={href} onClick={handleClick} className={className} {...rest}>
      {children}
    </Link>
  )
}
