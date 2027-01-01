import { Suspense } from 'react'
import AuthForm from '@/components/auth/auth-form'
import { signUp } from '@/features/auth/actions'
import { safeRoomReturn } from '@/features/auth/room-return'

export const metadata = { title: 'Create account' }
async function Content({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeRoomReturn((await searchParams).next)
  return (
    <div className="px-4 py-16">
      <h1 className="mb-8 text-center text-3xl font-bold">Create Account</h1>
      <AuthForm
        action={signUp}
        submitLabel="Create account"
        returnTo={next}
        switchHref={'/login' + (next !== '/' ? '?next=' + encodeURIComponent(next) : '')}
        switchText="Already have an account? Sign in"
        newPassword
      />
    </div>
  )
}
export default function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-ink-400">Loading sign up…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  )
}
