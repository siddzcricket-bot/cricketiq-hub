'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import { readProfile } from './profile'
import { recoveryEmail, recoveryOrigin } from './recovery'
import type { AuthState } from './actions'

export async function saveProfile(_previous: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Sign in again to update your personal details.' }

  const profile = readProfile(form)
  if (!profile.data) return { error: profile.error }

  // Only these personal details can be changed here. Email and roles are separate.
  const { error } = await supabase.auth.updateUser({ data: profile.data })
  if (error) return { error: 'We could not save your profile. Please try again.' }

  revalidatePath('/profile')
  return { message: 'Your personal details have been saved.' }
}

// If email confirmation has been disabled at the project level, refuse to
// request a change. Supabase must retain control of validating the new address.
async function emailConfirmationEnabled() {
  try {
    const response = await fetch(
      new URL('/auth/v1/settings', process.env.NEXT_PUBLIC_SUPABASE_URL!),
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!response.ok) return false
    const settings = await response.json()
    return settings.mailer_autoconfirm === false
  } catch {
    return false
  }
}

export async function requestEmailChange(_previous: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Sign in again to request an email change.' }
  if (!user.email_confirmed_at)
    return { error: 'Verify your current email before requesting a change.' }

  const email = recoveryEmail(form.get('new_email'))?.toLowerCase()
  const confirmation = recoveryEmail(form.get('confirm_email'))?.toLowerCase()
  const password = String(form.get('current_password') ?? '')
  if (!email) return { error: 'Enter a valid new email address.' }
  if (email !== confirmation) return { error: 'The new email addresses do not match.' }
  if (email === user.email.toLowerCase())
    return { error: 'Enter an email address different from your current one.' }
  if (!password) return { error: 'Enter your current password to authorize this request.' }
  if (!(await emailConfirmationEnabled())) {
    return { error: 'Email changes are temporarily unavailable. Please contact support.' }
  }

  // Reauthenticate the same account before beginning a sensitive change.
  const result = await supabase.auth.signInWithPassword({ email: user.email, password })
  if (result.error || result.data.user?.id !== user.id) {
    return { error: 'We could not verify your password. Check it and try again.' }
  }

  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: new URL('/auth/email-change', recoveryOrigin(SITE_URL)).toString() },
  )
  if (error) {
    if (error.status === 429)
      return { error: 'Too many requests. Wait a few minutes before trying again.' }
    return { error: 'We could not request the email change. Check the address and try again.' }
  }

  revalidatePath('/profile')
  return {
    message:
      'Check your current and new email inboxes for confirmation links. Continue using your current email until the new address is confirmed.',
  }
}
