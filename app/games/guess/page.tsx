import { pageMetadata } from '@/features/seo/catalog'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { groupGuessRows, type GuessRow } from '@/features/games/guess'
import GuessGame from './game'
async function Game() {
  await connection()
  const client = createPublicClient(),
    rows: GuessRow[] = []
  // Avoid PostgREST's default 1,000-row response ceiling.
  for (let after = 0; ; ) {
    const { data, error } = await client
      .from('guess_player_hints')
      .select('id,player_name,country,era,role,difficulty,hint,explanation')
      .eq('is_published', true)
      .is('deleted_at', null)
      .gt('id', after)
      .order('id')
      .limit(500)
    if (error)
      return (
        <main className="mx-auto max-w-4xl p-5">
          <h1 className="text-3xl font-bold">Guess the Cricketer</h1>
          <p className="mt-3 text-status-error" role="alert">
            The player bank is temporarily unavailable. Please try again later.
          </p>
        </main>
      )
    const part = (data ?? []) as GuessRow[]
    rows.push(...part)
    if (part.length < 500) break
    after = part[part.length - 1].id
  }
  return <GuessGame players={groupGuessRows(rows)} />
}
export default function Page() {
  return (
    <Suspense fallback={<p className="p-5">Loading player clues…</p>}>
      <Game />
    </Suspense>
  )
}

export const metadata = pageMetadata('/games/guess')
