import { Suspense } from 'react'
import { headers } from 'next/headers'
import { ADS_ENABLED, type AdPlacement } from '@/features/ads/config'
import AdSlotClient from './ad-slot-client'

type Props = { placement: AdPlacement; className?: string }

// Request-scoped decision: never cache one visitor's regional advertising
// policy and reuse it for another visitor. Do not request precise location.
async function RegionalAdSlot(props: Props) {
  const requestHeaders = await headers()
  if (requestHeaders.get('sec-gpc') === '1') return null

  const country = requestHeaders.get('cf-ipcountry')?.toUpperCase()
  const localPreview =
    process.env.NODE_ENV === 'development' ||
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(requestHeaders.get('host') ?? '')

  // Initial India-first launch. Revisit this setting before the substantive
  // DPDP Act provisions commence in May 2027; default to opt-in after that.
  // Unknown countries and all other regions retain an explicit choice.
  const indiaAutoUntil = Date.parse('2027-05-13T00:00:00+05:30')
  // This server-only request-time check intentionally expires the regional policy.
  // eslint-disable-next-line react-hooks/purity
  const automatic = localPreview || (country === 'IN' && Date.now() < indiaAutoUntil)

  return <AdSlotClient {...props} automatic={automatic} />
}

export default function AdSlot(props: Props) {
  if (!ADS_ENABLED) return null
  // Keep the request-time country check outside the prerendered page shell.
  return (
    <Suspense fallback={null}>
      <RegionalAdSlot {...props} />
    </Suspense>
  )
}
