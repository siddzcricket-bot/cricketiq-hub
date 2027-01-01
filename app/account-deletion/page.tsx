import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Delete your CricketIQ account' }

async function changeRequest(form: FormData) {
  'use server'
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login')
  const cancel = form.get('intent') === 'cancel'
  if (!cancel && form.get('confirm') !== 'yes') redirect('/account-deletion?status=confirm')
  const { error } = await db.rpc(cancel ? 'mobile_cancel_deletion' : 'mobile_request_deletion')
  redirect('/account-deletion?status=' + (error ? 'error' : cancel ? 'cancelled' : 'requested'))
}

async function RequestForm({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = (await searchParams).status
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return <p><Link href="/login" className="text-blue-400 font-bold">Sign in</Link> with the account you wish to delete, then return to this page. If you cannot sign in, <Link href="/contact-us" className="text-blue-400">contact support</Link>.</p>
  const { data, error } = await db.from('mobile_account_deletion_requests').select('requested_at').eq('user_id', user.id).maybeSingle()
  if (error) return <p role="alert">The request service is temporarily unavailable. <Link href="/contact-us" className="text-blue-400">Contact support.</Link></p>
  return (
    <section className="space-y-4 rounded-xl border border-navy-700 bg-navy-900 p-6">
      <p>Signed in as <strong>{user.email}</strong></p>
      {status === 'error' && <p role="alert" className="text-status-error">The request could not be updated. Please try again or contact support.</p>}
      {status === 'confirm' && <p role="alert">Please confirm that you understand the effect of deleting your account.</p>}
      {status === 'cancelled' && <p role="status">Your request was cancelled.</p>}
      {data ? <form action={changeRequest} className="space-y-4">
        <p role="status">Your deletion request is pending administrative review. You may cancel before it is processed.</p>
        <button name="intent" value="cancel" className="rounded-lg border border-navy-700 px-4 py-3 font-semibold">Cancel Deletion Request</button>
      </form> : <form action={changeRequest} className="space-y-4">
        <label className="flex items-start gap-3"><input type="checkbox" name="confirm" value="yes" required className="mt-1" /> I understand that this request affects my website and mobile account.</label>
        <button name="intent" value="request" className="rounded-lg bg-red-700 px-4 py-3 font-bold text-white">Request Permanent Deletion</button>
      </form>}
    </section>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-12">
    <h1 className="text-3xl font-black">Delete Your CricketIQ Account</h1>
    <p className="text-ink-400">This service covers both CricketIQ Hub and CricketIQ Quiz. Deletion removes your sign-in, personal profile, quiz attempts, Friendly Challenge rooms you created and rooms you host. Public editorial material and necessary moderation or security records may be retained where appropriate; personal references should be removed where possible.</p>
    <p className="text-ink-400">Requests are reviewed manually. You can cancel while pending. Clear the app storage or uninstall the app to remove locally saved practice data from your device.</p>
    <Suspense fallback={<p>Checking your account…</p>}><RequestForm searchParams={searchParams} /></Suspense>
    <Link href="/privacy-policy" className="text-blue-400">Privacy policy</Link>
  </main>
}
