'use server'

import { readProfile } from './profile'
import { recoveryEmail } from './recovery'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { safeRoomReturn } from './room-return'

export type AuthState = { error?: string; message?: string }

function readCredentials(formData: FormData) {
  return {
    email: String(formData.get('email') ?? '').trim(),
    password: String(formData.get('password') ?? ''),
  }
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = readCredentials(formData)

  if (!recoveryEmail(email)) return { error: 'Enter a valid email address.' }
  if (password.length < 8) return { error: 'Password must be at least 8 characters.' }

  const profile = readProfile(formData)
  if (!profile.data) return { error: profile.error }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: profile.data },
  })
  if (error) {
    if (error.status === 429)
      return { error: 'Too many registration attempts. Please try again in a few minutes.' }
    if (error.code === 'weak_password')
      return { error: 'Choose a stronger password with letters, numbers and symbols.' }
    return {
      error:
        'We could not complete registration. Check your details or sign in if you already have an account.',
    }
  }
  if (data.session) redirect(safeRoomReturn(formData.get('returnTo')))
  return {
    message:
      'Check your inbox for a confirmation link before signing in. If you already have an account, sign in with your existing password.',
  }
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = readCredentials(formData)

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    if (error.code === 'email_not_confirmed') {
      return { error: 'Please confirm your email first. Check your inbox for the link.' }
    }
    // Same message for wrong email or password, so the form doesn't reveal which accounts exist.
    return { error: 'Email or password is incorrect.' }
  }

  redirect(safeRoomReturn(formData.get('returnTo')))
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
