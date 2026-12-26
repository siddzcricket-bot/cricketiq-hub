import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import { recoveryCode, recoveryOrigin } from '@/features/auth/recovery'
import { clearRecoverySession, markRecoverySession } from '@/features/auth/recovery-session'

// The default Supabase reset email redirects here with a one-time PKCE code.
// Use one fixed destination rather than allowing query-string redirects.
export async function GET(request: Request) {
  const origin = recoveryOrigin(SITE_URL)
  function go(valid: boolean) {
    const response = NextResponse.redirect(new URL(valid ? '/reset-password' : '/reset-password?error=invalid', origin), 303)
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  await clearRecoverySession()
  const code = recoveryCode(new URL(request.url).searchParams)
  if (!code) return go(false)

  const supabase = await createClient()
  let exchanged = false
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      code.code, code.flowId ? { flowId: code.flowId } : undefined,
    )
    if (error || !data.session || !data.user) return go(false)
    exchanged = true

    // The installed SDK carries the recovery redirect type from the PKCE
    // verifier. A sign-up or ordinary login code must not unlock this form.
    if (!('redirectType' in data) || data.redirectType !== 'recovery' ||
        !await markRecoverySession(supabase, data.session.access_token, data.user.id)) {
      await supabase.auth.signOut({ scope: 'local' })
      return go(false)
    }
    return go(true)
  } catch {
    // If verification failed after exchanging a code, do not leave the newly
    // created recovery session signed in. Leave unrelated sessions alone.
    if (exchanged) {
      try { await supabase.auth.signOut({ scope: 'local' }) } catch { /* Fail closed in the reset UI. */ }
      await clearRecoverySession()
    }
    return go(false)
  }
}
