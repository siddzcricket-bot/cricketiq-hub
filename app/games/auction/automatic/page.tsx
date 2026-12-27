import { Suspense } from 'react'
import Link from 'next/link'
import { signedIn } from '@/features/contributor/data'
import AutomaticGame from './game'
async function Content({ params }: { params: Promise<{ mode?: string; game?: string }> }) {
  const p = await params
  await signedIn(
    '/games/auction/automatic' +
      (p.game ? '?game=' + encodeURIComponent(p.game) : p.mode === 'multi' ? '?mode=multi' : ''),
  )
  return (
    <AutomaticGame initialMode={p.mode === 'multi' ? 'multi' : 'solo'} initialGame={p.game ?? ''} />
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; game?: string }>
}) {
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Link href="/games/auction" className="text-blue-400">
        ← Auction Arena
      </Link>
      <Suspense fallback="Loading automatic auction…">
        <Content params={searchParams} />
      </Suspense>
    </main>
  )
}
