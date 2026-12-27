import { Suspense } from 'react'
import Link from 'next/link'
import { signedIn } from '@/features/contributor/data'
import { profileFields, profileValue } from '@/features/auth/profile'

export const metadata = { title: 'My profile', robots: { index: false, follow: false } }

async function Account() {
  const { user, allowed, supabase } = await signedIn('/profile')
  const { data: admin } = await supabase.rpc('is_admin')
  const details = profileFields.map(([name, label]) => [label, profileValue(user.user_metadata?.[name])])
  const account = [
    ['Email address', user.email],
    ['Email verification', user.email_confirmed_at ? 'Verified' : 'Awaiting verification'],
    ['Account type', admin ? 'Administrator' : allowed ? 'Contributor' : 'Member'],
    ['Member since', new Date(user.created_at).toLocaleDateString('en-IN', {dateStyle: 'long', timeZone: 'Asia/Kolkata'})],
  ]
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <h1 className="text-3xl font-bold">My profile</h1>
      {[details, account].map((rows, index) => (
        <section key={index} className="rounded-xl border border-navy-700 bg-navy-900 p-6">
          <h2 className="mb-5 text-xl font-bold">{index ? 'Account information' : 'Personal details'}</h2>
          <dl className="grid gap-5 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-sm text-ink-400">{label}</dt>
                <dd className="mt-1 wrap-anywhere font-semibold">{value || 'Not provided'}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <Link className="cricket-inline-action text-blue-400" href="/forgot-password">Request a password reset</Link>
    </div>
  )
}

export default function ProfilePage() {
  return <Suspense fallback={<p role="status">Loading your profile…</p>}><Account /></Suspense>
}
