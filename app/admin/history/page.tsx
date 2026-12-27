import { Suspense } from 'react'
import ContentDashboard from '@/components/content-admin/dashboard'
import type { RawParams } from '@/features/admin/list-params'
export const metadata = { title: 'History CMS', robots: { index: false, follow: false } }
export default function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <Suspense fallback={<p className="p-5 text-ink-400">Loading content management…</p>}>
      <ContentDashboard kind="history" section="" promise={searchParams} />
    </Suspense>
  )
}
