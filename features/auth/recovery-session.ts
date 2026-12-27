import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import {
  RECOVERY_COOKIE,
  RECOVERY_SECONDS,
  recoveryBinding,
  recoveryOrigin,
  validRecoveryBinding,
} from './recovery'

type Supabase = Awaited<ReturnType<typeof createClient>>

function cookieOptions(maxAge: number) {
  return {
    path: '/reset-password',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: recoveryOrigin(SITE_URL).startsWith('https:'),
    maxAge,
  }
}

// Verify the fresh recovery token before marking this browser/session as ready.
export async function markRecoverySession(
  supabase: Supabase,
  token: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase.auth.getClaims(token)
  const claims = data?.claims
  if (error || !claims || claims.sub !== userId || !claims.session_id) return false
  const store = await cookies()
  store.set(RECOVERY_COOKIE, recoveryBinding(claims, Date.now()), cookieOptions(RECOVERY_SECONDS))
  return true
}

export async function clearRecoverySession() {
  const store = await cookies()
  store.set(RECOVERY_COOKIE, '', cookieOptions(0))
}

// Do not rely on the browser marker alone: it must match the authenticated
// user's verified JWT session, including after a refresh or account switch.
export async function hasRecoverySession(supabase: Supabase): Promise<boolean> {
  const store = await cookies(),
    marker = store.get(RECOVERY_COOKIE)?.value
  if (!marker) return false
  try {
    const { data, error } = await supabase.auth.getClaims()
    const claims = data?.claims
    return !error && !!claims && validRecoveryBinding(marker, claims, Date.now())
  } catch {
    return false
  }
}
