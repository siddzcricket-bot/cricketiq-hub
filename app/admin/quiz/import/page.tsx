import { Suspense } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { requireAdmin } from '@/features/admin/auth'
import { getQuizCategories } from '@/features/admin/quiz-list'
import ImportForm from './import-form'
import QuizManagementNav from '@/components/admin/quiz-management-nav'

export const metadata = {
  title: 'Bulk quiz import | Admin',
  robots: { index: false, follow: false },
}

async function Content() {
  const { supabase } = await requireAdmin()
  const categories = await getQuizCategories(supabase)
  return <ImportForm categories={categories} />
}

export default function Page() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <Link
          href="/admin/quiz"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 cricket-inline-action"
        >
          <ArrowLeft size={15} /> All questions
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Bulk quiz import</h1>
        <p className="mt-2 text-sm text-ink-400">
          Upload your question bank, review validation results and choose when to publish.
        </p>
      </header>
      <QuizManagementNav active="import" />
      <Suspense fallback={<p className="text-ink-400">Loading import workspace…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
