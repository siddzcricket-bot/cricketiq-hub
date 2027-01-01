import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'
import { getQuizCategories } from '@/features/admin/quiz-list'
import { validId } from '@/features/admin/quiz-list-params'
import QuizQuestionForm from '@/components/admin/quiz-question-form'

export const metadata = {
  title: 'Edit quiz question | Admin',
  robots: { index: false, follow: false },
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!validId(id)) notFound()
  const { supabase } = await requireAdmin()

  // Correct answer keys are read only after the admin authorization check.
  const [question, options, answer, categories] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('id, question_text, explanation, category_id, era, format, difficulty, is_published, country_override, country_codes')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('quiz_options')
      .select('id, option_order, option_text')
      .eq('question_id', id)
      .order('option_order'),
    supabase
      .from('quiz_answer_keys')
      .select('correct_option_id')
      .eq('question_id', id)
      .maybeSingle(),
    getQuizCategories(supabase),
  ])
  if (question.error || options.error || answer.error)
    throw new Error('Unable to load the question')
  if (!question.data) notFound()

  const answerOptions = options.data ?? []
  return (
    <QuizQuestionForm
      categories={categories}
      question={{
        ...question.data,
        options: [1, 2, 3, 4].map(
          (order) =>
            answerOptions.find((option) => option.option_order === order)?.option_text ?? '',
        ),
        correct:
          answerOptions.find((option) => option.id === answer.data?.correct_option_id)
            ?.option_order ?? null,
      }}
    />
  )
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/admin/quiz" className="text-sm text-blue-400 hover:text-blue-300">
        ← All questions
      </Link>
      <h1 className="text-2xl font-extrabold">Edit Question</h1>
      <Suspense fallback={<p className="text-ink-400">Loading question editor…</p>}>
        <Content params={params} />
      </Suspense>
    </div>
  )
}
