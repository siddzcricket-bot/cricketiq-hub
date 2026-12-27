import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { getQuizCategories } from '@/features/admin/quiz-list'
import QuizQuestionForm from '@/components/admin/quiz-question-form'

export const metadata = {
  title: 'New quiz question | Admin',
  robots: { index: false, follow: false },
}

async function Content() {
  const { supabase } = await requireAdmin()
  const categories = await getQuizCategories(supabase)
  return <QuizQuestionForm categories={categories} />
}

export default function Page() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/quiz" className="text-sm text-blue-400 hover:text-blue-300">
        ← All questions
      </Link>
      <h1 className="text-2xl font-extrabold">New question</h1>
      <Suspense fallback={<p className="text-ink-400">Loading question editor…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
