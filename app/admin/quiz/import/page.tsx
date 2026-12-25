import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import ImportForm from './import-form'

export const metadata = { title: 'Bulk quiz import | Admin', robots: { index: false, follow: false } }

async function Content() {
  await requireAdmin()
  return <ImportForm />
}

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/quiz" className="text-sm text-blue-400 hover:text-blue-300">← All questions</Link>
      <h1 className="text-2xl font-extrabold">Bulk quiz import</h1>
      <Suspense fallback={<p className="text-ink-400">Loading…</p>}><Content /></Suspense>
    </div>
  )
}
