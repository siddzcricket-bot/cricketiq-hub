import { Suspense } from 'react'
import Link from 'next/link'
import {
  requireContributor,
  analyticsDates,
  type Analytics as Data,
} from '@/features/contributor/data'
import Analytics from '@/components/contributor/analytics'
async function Content({ params }: { params: Promise<{ from?: string; to?: string }> }) {
  const { supabase } = await requireContributor()
  const { from, to } = analyticsDates((await params).from, (await params).to)
  const { data, error } = await supabase.rpc('editorial_analytics', {
    p_from: from,
    p_to: to,
    p_admin: false,
  })
  if (error) throw Error(error.message)
  return <Analytics data={data as Data} from={from} to={to} />
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <Link href="/contributor">← Contributor Studio</Link>
      <Suspense fallback="Loading analytics…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
