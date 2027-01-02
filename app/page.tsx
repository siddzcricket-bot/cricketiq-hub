import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import { JsonLd } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import SwissHome from '@/components/articles/swiss-home'

export default function HomePage() {
  return <div className="mx-auto max-w-[1420px] px-4 py-4 sm:px-6 sm:py-6">
    <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
      { '@type': 'Organization', '@id': SITE_URL + '/#organization', name: 'CricketIQ', url: SITE_URL },
      { '@type': 'WebSite', '@id': SITE_URL + '/#website', name: 'CricketIQ', url: SITE_URL, publisher: { '@id': SITE_URL + '/#organization' } },
    ] }}/>
    <Suspense fallback={<div role="status" className="swiss-home-loading"><span className="cricket-brand-ball loading-cricket-ball h-8 w-8 rounded-full" aria-hidden="true"/> Loading CricketIQ…<div className="swiss-skeleton" aria-hidden="true"/></div>}>
      <SwissHome/>
    </Suspense>
  </div>
}
export const metadata = pageMetadata('/')
