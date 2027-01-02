'use client'

import { useEffect, useState } from 'react'

// Animate only dashboard counts. The server and accessible text always contain
// the true value, and live auction timers never use the animation.
export function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const start = performance.now()
    function tick(time: number) {
      const progress = Math.min(1, (time - start) / 420)
      setShown(Math.round(value * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <><span aria-hidden="true">{shown}</span><span className="sr-only">{value}</span></>
}
