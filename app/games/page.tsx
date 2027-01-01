import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5">
      <h1 className="text-4xl font-black">Cricket Games</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Daily Challenge', 'daily'],
          ['Guess the Cricketer', 'guess'],
          ['Friendly Challenge', 'friends'],
          ['Auction Simulator', 'auction'],
        ].map(([n, p]) => (
          <Link
            key={p}
            href={'/games/' + p}
            className="rounded-xl border border-navy-700 bg-navy-900 p-6 text-xl font-bold"
          >
            {n} →
          </Link>
        ))}
      </div>
    </div>
  )
}

export const metadata = pageMetadata('/games')
