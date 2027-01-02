import { Suspense } from 'react'
import Rooms from './rooms'

export const metadata = { title: 'Multiplayer cricket rooms | CricketIQ' }
async function Content({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; code?: string; projector?: string; kind?: string }>
}) {
  const p = await searchParams
  return (
    <div
      className={
        'mx-auto space-y-5 p-4 sm:p-6 ' +
        (p.projector === '1' ? 'max-w-[1700px]' : 'max-w-[1440px]')
      }
    >
      {p.projector !== '1' && (
        <div>
          <h1 className="text-3xl font-black sm:text-4xl">
            {p.kind === 'tournament'
              ? 'Tournament Rooms'
              : p.kind === 'auction'
                ? 'Auction Rooms'
                : 'Multiplayer Cricket Rooms'}
          </h1>
          <p className="mt-1 text-sm text-ink-400">
            {p.kind === 'tournament'
              ? 'Set up a competition or follow live scores.'
              : 'Host a room or join with an invitation.'}
          </p>
        </div>
      )}
      <Rooms
        key={p.kind ?? 'all'}
        initialKind={
          p.kind === 'tournament' ? 'tournament' : p.kind === 'auction' ? 'auction' : undefined
        }
        initialRoom={typeof p.room === 'string' ? p.room : ''}
        initialCode={typeof p.code === 'string' ? p.code : ''}
        projector={p.projector === '1'}
      />
    </div>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; code?: string; projector?: string; kind?: string }>
}) {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-6xl p-8 text-ink-400">Loading cricket rooms…</div>}
    >
      <Content searchParams={searchParams} />
    </Suspense>
  )
}
