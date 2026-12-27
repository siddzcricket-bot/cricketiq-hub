import { pageMetadata } from '@/features/seo/catalog'
import Tournament from './tournament'
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-5">
      <p className="font-bold uppercase tracking-widest text-orange-500">Local cricket</p>
      <h1 className="text-4xl font-black">Tournament Manager</h1>
      <a className="block rounded-xl border border-blue-500 p-4 text-blue-400" href="/rooms">
        Host or view shared tournament →
      </a>
      <Tournament />
    </div>
  )
}

export const metadata = pageMetadata('/tournaments')
