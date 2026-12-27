// Password recovery validation shared by the server actions and callback.
export const RECOVERY_PATH = '/auth/recovery'
export const RECOVERY_COOKIE = 'cricketiq-password-recovery'
export const RECOVERY_SECONDS = 15 * 60
export const RECOVERY_INVALID =
  'This reset link is invalid, expired or already used. Request a new link and open it in the same browser.'
export const RECOVERY_SENT =
  'If an account is registered to this email, a password reset link will be sent. Check your inbox and spam folder. If it does not arrive, wait a few minutes before requesting another link.'

export function recoveryOrigin(siteUrl: string): string {
  const url = new URL(siteUrl)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  // Only the configured application origin may receive a recovery code.
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Configure NEXT_PUBLIC_SITE_URL with the application origin.')
  }
  return url.origin
}

export function recoveryEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

export function validateNewPassword(password: unknown, confirmation: unknown): string | null {
  if (typeof password !== 'string' || password.length < 8)
    return 'Password must be at least 8 characters.'
  if (new TextEncoder().encode(password).length > 72)
    return 'Password must be no more than 72 bytes.'
  if (password !== confirmation) return 'The passwords do not match.'
  return null
}

type RecoveryIdentity = { sub: string; session_id: string }

export function recoveryBinding(identity: RecoveryIdentity, now: number): string {
  return JSON.stringify({
    user: identity.sub,
    session: identity.session_id,
    expires: now + RECOVERY_SECONDS * 1000,
  })
}

export function validRecoveryBinding(
  binding: string | undefined,
  identity: RecoveryIdentity,
  now: number,
): boolean {
  // The cookie is an application flow marker, not proof of identity. The
  // supplied identity must come from a Supabase-verified session.
  if (!binding || !identity.sub || !identity.session_id) return false
  try {
    const data = JSON.parse(binding)
    return (
      data.user === identity.sub &&
      data.session === identity.session_id &&
      Number.isFinite(data.expires) &&
      data.expires > now &&
      data.expires <= now + RECOVERY_SECONDS * 1000
    )
  } catch {
    return false
  }
}

export function recoveryCode(params: URLSearchParams): { code: string; flowId?: string } | null {
  // Ignore untrusted redirect targets or error descriptions supplied in URLs.
  if (params.has('error') || params.has('error_code') || params.has('error_description'))
    return null
  const code = params.get('code'),
    flowId = params.get('sb_flow_id')
  if (!code || params.getAll('code').length !== 1 || code.length > 2048 || /\s/.test(code))
    return null
  if (
    flowId !== null &&
    (!/^[A-Za-z0-9_-]{8,64}$/.test(flowId) || params.getAll('sb_flow_id').length !== 1)
  )
    return null
  return flowId ? { code, flowId } : { code }
}

// Supabase can fall back to the Site URL when a requested callback is not
// allowlisted. Forward only the authentication parameters, never a `next` URL.
export function siteAuthCallback(params: URLSearchParams, siteUrl: string): URL | null {
  if (!params.has('code')) return null
  const url = new URL(RECOVERY_PATH, recoveryOrigin(siteUrl))
  url.searchParams.set('source', 'site')
  const code = recoveryCode(params)
  if (code) {
    url.searchParams.set('code', code.code)
    if (code.flowId) url.searchParams.set('sb_flow_id', code.flowId)
  }
  return url
}
