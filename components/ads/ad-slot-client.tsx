'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ADS_ENABLED,
  adDocument,
  adUnits,
  selectAdUnit,
  type AdPlacement,
} from '@/features/ads/config'
import { AdvertisingPreferences, useAdvertisingChoice } from './preferences'

function AdFrame({ placement }: { placement: AdPlacement }) {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = container.current
    if (!element) return
    // Measure the actual available content width, including mobile page padding.
    const measure = () => setWidth(Math.floor(element.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const unit = selectAdUnit(placement, width)
  const size = unit ? adUnits[unit] : null

  return (
    <div ref={container} className="w-full min-w-0">
      {unit && size && (
        <aside aria-label="Advertisement" className="flex flex-col items-center gap-2">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-400">Advertisement</p>
          <iframe
            key={unit}
            title="Advertisement by Adsterra"
            srcDoc={adDocument(unit)}
            sandbox="allow-scripts allow-popups"
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            width={Math.min(size.width, width)}
            height={size.height}
            className="block max-w-full border-0"
          />
        </aside>
      )}
    </div>
  )
}

export default function AdSlotClient({
  placement,
  className,
  automatic,
}: {
  placement: AdPlacement
  className?: string
  automatic: boolean
}) {
  const choice = useAdvertisingChoice()
  // Wait for browser preferences, preserving an existing explicit opt-out.
  if (!ADS_ENABLED || choice === 'loading' || choice === 'decline') return null
  // No same-origin or top-level navigation permission: ad JavaScript cannot
  // read the parent page, access its cookies/storage, or redirect it.
  return (
    <div className={className}>
      {choice === 'unset' && !automatic ? (
        <AdvertisingPreferences compact />
      ) : (
        <AdFrame placement={placement} />
      )}
    </div>
  )
}
