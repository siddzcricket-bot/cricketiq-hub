import { Suspense } from 'react'
import ContentDashboard from '@/components/content-admin/dashboard'
import type { RawParams } from '@/features/admin/list-params'
async function Section({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>
  searchParams: Promise<RawParams>
}) {
  return <ContentDashboard kind="history" section={(await params).section} promise={searchParams} />
}
export default function Page(props: Parameters<typeof Section>[0]) {
  return (
    <Suspense fallback={<p className="p-5 text-ink-400">Loading content management…</p>}>
      <Section {...props} />
    </Suspense>
  )
}
