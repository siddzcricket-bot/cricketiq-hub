'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

// Clears the page-leaving state once the new route has rendered, so the page fades back in.
export default function RouteReset() {
  const pathname = usePathname()

  useEffect(() => {
    document.documentElement.classList.remove('route-leaving')
  }, [pathname])

  return null
}
