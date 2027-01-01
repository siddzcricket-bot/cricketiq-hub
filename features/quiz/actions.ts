'use server'

import { createClient } from '@/lib/supabase/server'
import { createPublicClient } from '@/lib/supabase/public'

export type AnswerSuccess = {
  ok: true
  isCorrect: boolean
  correctOptionId: number
  explanation: string
}

export type AnswerResult = AnswerSuccess | { ok: false; error: string }

export type SavedAnswer = {
  questionId: number
  optionId: number | null
  timeMs: number
}

export type SaveResult =
  | { ok: true; attemptId: number }
  | { ok: false; reason: 'guest' | 'invalid' | 'error' }

// Checks one answer on the server. optionId is null when time ran out.
export async function submitAnswer(
  questionId: number,
  optionId: number | null,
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

// Saves a finished quiz for the signed-in user. The database calculates the score.
export async function saveAttempt(
  answers: SavedAnswer[],
  totalSeconds: number,
  mode: string = 'standard',
): Promise<SaveResult> {
  const valid =
    Array.isArray(answers) &&
    answers.length >= 1 &&
    answers.length <= 20 &&
    answers.every(
      (answer) =>
        Number.isInteger(answer.questionId) &&
        answer.questionId > 0 &&
        (answer.optionId === null || (Number.isInteger(answer.optionId) && answer.optionId > 0)) &&
        Number.isFinite(answer.timeMs),
    ) &&
    Number.isFinite(totalSeconds)

  if (!valid) return { ok: false, reason: 'invalid' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { ok: false, reason: 'guest' }

  const { data, error } = await supabase.rpc('save_quiz_attempt', {
    p_answers: answers.map((answer) => ({
      question_id: answer.questionId,
      option_id: answer.optionId,
      time_ms: Math.round(answer.timeMs),
    })),
    p_time_seconds: Math.round(totalSeconds),
    p_mode: ['standard', 'practice', 'speed', 'survival', 'country'].includes(mode) ? mode : 'standard',
  })

  if (error || !data || data.length === 0) {
    return { ok: false, reason: 'error' }
  }

  return { ok: true, attemptId: (data[0] as { out_attempt_id: number }).out_attempt_id }
}
