'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import type { AuthState } from './actions'
import {
  RECOVERY_INVALID,
  RECOVERY_PATH,
  RECOVERY_SENT,
  recoveryEmail,
  recoveryOrigin,
  validateNewPassword,
} from './recovery'
import { clearRecoverySession, hasRecoverySession } from './recovery-session'

export async function requestPasswordReset(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = recoveryEmail(form.get('email'))
  if (!email) return { error: 'Enter a valid email address.' }

  let redirectTo: string
  try {
    redirectTo = recoveryOrigin(SITE_URL) + RECOVERY_PATH
  } catch {
    return {
      error: 'Password recovery is temporarily unavailable. Please contact CricketIQ support.',
    }
  }

  const supabase = await createClient()
  try {
    // The existing cookie-backed Supabase SSR client stores the PKCE verifier.
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) {
      // Do not leak account-specific SMTP or rate-limit details to visitors.
      console.warn('Password recovery request failed:', error.code ?? 'auth_error')
    }
  } catch {
    console.warn('Password recovery request could not be completed.')
  }
  return { message: RECOVERY_SENT }
}

export async function resetPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const password = form.get('password'),
    confirmation = form.get('confirmation')
  const validation = validateNewPassword(password, confirmation)
  if (validation) return { error: validation }

  const supabase = await createClient()
  if (!(await hasRecoverySession(supabase))) return { error: RECOVERY_INVALID }

  const result = await supabase.auth.updateUser({ password: String(password) }).catch(() => null)
  if (!result)
    return {
      error: 'The password could not be updated. Please try again or request a new reset link.',
    }
  const { error } = result
  if (error) {
    if (error.code === 'same_password')
      return { error: 'Choose a password different from your current password.' }
    if (error.code === 'weak_password')
      return { error: 'Choose a stronger password that meets the account security requirements.' }
    if (
      error.code === 'session_not_found' ||
      error.code === 'session_expired' ||
      error.status === 401
    ) {
      await clearRecoverySession()
      return { error: RECOVERY_INVALID }
    }
    return {
      error: 'The password could not be updated. Please try again or request a new reset link.',
    }
  }

  await clearRecoverySession()
  // After a successful update, end the recovery session and request revocation
  // of other refresh sessions. The user signs in again with the new password.
  try {
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'global' })
    if (signOutError) await supabase.auth.signOut({ scope: 'local' })
  } catch {
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      /* Password was already updated. */
    }
  }
  redirect('/login?reset=success')
}
