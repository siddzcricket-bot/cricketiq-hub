import { Suspense } from 'react'
import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { ResetPasswordForm } from '@/components/auth/recovery-form'
import { RECOVERY_INVALID } from '@/features/auth/recovery'
import { hasRecoverySession } from '@/features/auth/recovery-session'

export const metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}

async function Content({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams
  const supabase = await createClient()
  if (!params.error && (await hasRecoverySession(supabase))) return <ResetPasswordForm />

  return (
    <div className="mx-auto max-w-md rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-8">
      <ShieldAlert size={32} className="mb-4 text-status-error" aria-hidden="true" />
      <h1 className="text-2xl font-bold">Reset Link Required</h1>
      <p role="alert" className="mt-3 text-sm text-status-error">
        {RECOVERY_INVALID}
      </p>
      <Link href="/forgot-password" className="auction-button auction-primary mt-6 w-full">
        Request a New Reset Link
      </Link>
      <Link
        href="/login"
        className="cricket-inline-action mt-4 block text-center text-sm text-blue-400"
      >
        Back to sign in
      </Link>
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <section className="px-4 py-12 sm:py-16">
      <Suspense fallback={<p className="text-center text-ink-400">Verifying reset link…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </section>
  )
}
