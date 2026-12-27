import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site'
import { recoveryCode, recoveryOrigin } from '@/features/auth/recovery'

// Supabase performs the actual email change. This callback only exchanges the
// PKCE authorization code and returns the user to their account information.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const origin = recoveryOrigin(SITE_URL)
  function go(status: 'processed' | 'check' | 'invalid') {
    const response = NextResponse.redirect(new URL('/profile?emailChange=' + status, origin), 303)
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  if (params.has('error') || params.has('error_code')) return go('invalid')
  // With dual confirmation the first link may not issue an auth code.
  if (!params.has('code')) return go('check')

  const code = recoveryCode(params)
  if (!code) return go('invalid')
  const supabase = await createClient()
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      code.code,
      code.flowId ? { flowId: code.flowId } : undefined,
    )
    if (error || !data.user || !data.session) return go('invalid')
    return go('processed')
  } catch {
    return go('invalid')
  }
}
