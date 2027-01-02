import { ExperienceSettings } from '@/components/personalization/experience'
import { Suspense } from 'react'
import Link from 'next/link'
import { signedIn } from '@/features/contributor/data'
import { profileValue } from '@/features/auth/profile'
import { ProfileEditor, EmailChangeForm } from '@/components/auth/profile-editor'

export const metadata = { title: 'My profile', robots: { index: false, follow: false } }

type ProfilePageProps = { searchParams: Promise<{ emailChange?: string }> }

async function Account({ searchParams }: ProfilePageProps) {
  const { user, allowed, supabase } = await signedIn('/profile')
  const { data: admin } = await supabase.rpc('is_admin')
  const status = (await searchParams).emailChange

  const details = {
    first_name: profileValue(user.user_metadata?.first_name),
    last_name: profileValue(user.user_metadata?.last_name),
    country: profileValue(user.user_metadata?.country),
    phone_number: profileValue(user.user_metadata?.phone_number),
  }
  const account = [
    ['Email address (username)', user.email],
    ['Email verification', user.email_confirmed_at ? 'Verified' : 'Awaiting verification'],
    ['Account type', admin ? 'Administrator' : allowed ? 'Contributor' : 'Member'],
    [
      'Member since',
      new Date(user.created_at).toLocaleDateString('en-IN', {
        dateStyle: 'long',
        timeZone: 'Asia/Kolkata',
      }),
    ],
  ]
  const pendingEmail = user.new_email && user.new_email !== user.email ? user.new_email : null

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <h1 className="text-3xl font-bold">My Profile</h1>
      <ExperienceSettings name={details.first_name + " " + details.last_name} />
      {status === 'invalid' && (
        <p role="alert" className="text-status-error">
          This confirmation link could not be processed. Check your current email below or request a
          new link.
        </p>
      )}
      {(status === 'processed' || status === 'check') && (
        <p role="status" className="text-blue-400">
          Check your email status below. If confirmation is still pending, open the remaining
          confirmation link.
        </p>
      )}
      <section className="rounded-xl border border-navy-700 bg-navy-900 p-6">
        <h2 className="mb-5 text-xl font-bold">Personal Details</h2>
        <ProfileEditor initial={details} />
      </section>
      <section className="rounded-xl border border-navy-700 bg-navy-900 p-6">
        <h2 className="mb-5 text-xl font-bold">Account Information</h2>
        <dl className="grid gap-5 sm:grid-cols-2">
          {account.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-ink-400">{label}</dt>
              <dd className="mt-1 wrap-anywhere font-semibold">{value || 'Not provided'}</dd>
            </div>
          ))}
        </dl>
        {pendingEmail && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-navy-700 bg-navy-800 p-3 text-sm"
          >
            Confirmation pending for <strong className="wrap-anywhere">{pendingEmail}</strong>. Your
            current sign-in address remains active.
          </p>
        )}
      </section>
      <EmailChangeForm />
      <Link className="cricket-inline-action text-blue-400" href="/forgot-password">
        Request a password reset
      </Link>
    </div>
  )
}

export default function ProfilePage({ searchParams }: ProfilePageProps) {
  return (
    <Suspense fallback={<p role="status">Loading your profile…</p>}>
      <Account searchParams={searchParams} />
    </Suspense>
  )
}
