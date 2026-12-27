import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import { recoveryCode, recoveryOrigin } from '@/features/auth/recovery'
import { clearRecoverySession, markRecoverySession } from '@/features/auth/recovery-session'

// Handle the requested Supabase recovery callback and the Site URL fallback.
// Only fixed internal destinations are allowed.
export async function GET(request: Request) {
  const origin = recoveryOrigin(SITE_URL)
  const params = new URL(request.url).searchParams
  const fromSite = params.get('source') === 'site'
  function go(destination: '/reset-password' | '/reset-password?error=invalid' | '/') {
    const response = NextResponse.redirect(new URL(destination, origin), 303)
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  await clearRecoverySession()
  const code = recoveryCode(params)
  if (!code) return go('/reset-password?error=invalid')

  const supabase = await createClient()
  let exchanged = false
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      code.code,
      code.flowId ? { flowId: code.flowId } : undefined,
    )
    if (error || !data.session || !data.user) return go('/reset-password?error=invalid')
    exchanged = true

    // The installed SDK carries the recovery redirect type from the PKCE
    // verifier. A sign-up or ordinary login code must not unlock this form.
    if (!('redirectType' in data) || data.redirectType !== 'recovery') {
      // A normal email-confirmation/sign-in code may also reach the Site URL.
      // Keep that authenticated session, but never grant it password recovery.
      if (fromSite) return go('/')
      await supabase.auth.signOut({ scope: 'local' })
      return go('/reset-password?error=invalid')
    }
    if (!(await markRecoverySession(supabase, data.session.access_token, data.user.id))) {
      await supabase.auth.signOut({ scope: 'local' })
      return go('/reset-password?error=invalid')
    }
    return go('/reset-password')
  } catch {
    // If verification failed after exchanging a code, do not leave the newly
    // created recovery session signed in. Leave unrelated sessions alone.
    if (exchanged) {
      try {
        await supabase.auth.signOut({ scope: 'local' })
      } catch {
        /* Fail closed in the reset UI. */
      }
      await clearRecoverySession()
    }
    return go('/reset-password?error=invalid')
  }
}
