import { Suspense } from 'react'
import AuthForm from '@/components/auth/auth-form'
import { signIn } from '@/features/auth/actions'
import { safeRoomReturn } from '@/features/auth/room-return'

export const metadata = { title: 'Sign in' }
async function Content({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>
}) {
  const params = await searchParams
  const next = safeRoomReturn(params.next)
  return (
    <div className="px-4 py-16">
      <h1 className="mb-8 text-center text-3xl font-bold">Sign in</h1>
      {params.reset === 'success' && (
        <p
          role="status"
          className="mx-auto mb-4 max-w-sm rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-status-success"
        >
          Password updated successfully. Sign in with your new password.
        </p>
      )}
      <AuthForm
        action={signIn}
        returnTo={next}
        submitLabel="Sign in"
        switchHref={'/signup' + (next !== '/' ? '?next=' + encodeURIComponent(next) : '')}
        switchText="New here? Create an account"
      />
    </div>
  )
}
export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>
}) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-ink-400">Loading sign in…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  )
}
