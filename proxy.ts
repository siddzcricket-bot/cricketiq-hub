import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SITE_URL } from '@/lib/site'
import { RECOVERY_PATH, siteAuthCallback } from '@/features/auth/recovery'

export async function proxy(request: NextRequest) {
  // Email links can return to /?code=... instead of the requested callback.
  // Route them before rendering the homepage or refreshing any existing session.
  if (request.method === 'GET' && request.nextUrl.pathname === '/') {
    const callback = siteAuthCallback(request.nextUrl.searchParams, SITE_URL)
    if (callback) {
      const redirect = NextResponse.redirect(callback, 303)
      redirect.headers.set('Cache-Control', 'no-store')
      redirect.headers.set('Referrer-Policy', 'no-referrer')
      return redirect
    }
  }

  // The callback exchanges and verifies its own auth session. Refreshing here
  // first could interfere with the one-time PKCE verifier.
  if (
    request.method === 'GET' &&
    [RECOVERY_PATH, '/auth/email-change'].includes(request.nextUrl.pathname)
  ) {
    return NextResponse.next({ request })
  }

  // Anonymous visitors have no Supabase session to refresh. Protected pages
  // still enforce authorization in their own server-side access guards.
  if (
    !request.cookies.getAll().some((cookie) => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name))
  ) {
    return NextResponse.next({ request })
  }
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Refreshes the session cookie if needed. Do not remove this call.
  await supabase.auth.getUser()

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|ads.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf|woff2?)$).*)',
  ],
}
