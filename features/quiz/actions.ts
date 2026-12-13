'use server'

import { createPublicClient } from '@/lib/supabase/public'

export type AnswerSuccess = {
  ok: true
  isCorrect: boolean
  correctOptionId: number
  explanation: string
}

export type AnswerResult = AnswerSuccess | { ok: false; error: string }

// Checks one answer on the server. optionId is null when time ran out.
export async function submitAnswer(
  questionId: number,
  optionId: number | null
): Promise<AnswerResult> {
  if (!Number.isInteger(questionId) || questionId <= 0) {
    return { ok: false, error: 'Invalid question.' }
  }
  if (optionId !== null && (!Number.isInteger(optionId) || optionId <= 0)) {
    return { ok: false, error: 'Invalid option.' }
  }

  const supabase = createPublicClient()
  const { data, error } = await supabase.rpc('submit_answer', {
    p_question_id: questionId,
    p_option_id: optionId,
  })

  if (error || !data || data.length === 0) {
    return { ok: false, error: 'Could not check this answer. Please try again.' }
  }

  const row = data[0] as {
    is_correct: boolean
    correct_option_id: number
    explanation: string
  }

  return {
    ok: true,
    isCorrect: row.is_correct,
    correctOptionId: row.correct_option_id,
    explanation: row.explanation,
  }
}