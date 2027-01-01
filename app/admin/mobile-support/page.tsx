import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/features/admin/auth'

export const metadata = { title: 'Mobile support', robots: { index: false, follow: false } }

async function moderate(form: FormData) {
  'use server'
  const { supabase } = await requireAdmin()
  const user = String(form.get('user') ?? '')
  const report = Number(form.get('report'))
  const chat = Number(form.get('chat'))
  let error = true
  if (user && form.get('confirm') === 'yes' && /^[0-9a-f-]{36}$/i.test(user)) {
    error = !!(await supabase.rpc('mobile_fulfill_deletion', { p_user: user })).error
  } else if (Number.isSafeInteger(chat) && chat > 0) {
    error = !!(await supabase.rpc('friend_chat_resolve', {p_message:chat})).error
  } else if (Number.isSafeInteger(report) && report > 0) {
    error = !!(await supabase.rpc('mobile_resolve_report', { p_id: report })).error
  }
  redirect('/admin/mobile-support?status=' + (error ? 'error' : 'done'))
}

async function Queue({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase } = await requireAdmin()
  const status = (await searchParams).status
  const [reports, deletions, chatReports] = await Promise.all([
    supabase.from('mobile_question_reports').select('id,question_id,reason,note,created_at').is('resolved_at', null).order('created_at').limit(100),
    supabase.from('mobile_account_deletion_requests').select('user_id,requested_at').order('requested_at').limit(100),
    supabase.rpc('friend_chat_admin_reports'),
  ])
  if (reports.error || deletions.error) return <p role="alert">Support queue unavailable. Verify mobile database migration 0028.</p>
  return <div className="space-y-6">
    {status && <p role="status">{status === 'done' ? 'Request processed.' : 'Action failed. Check the request and database logs before retrying.'}</p>}
    <section className="space-y-3"><h2 className="text-xl font-bold">Room Chat Reports</h2>
      {chatReports.error ? <p className="text-ink-400">Chat queue unavailable. Apply migration 0031.</p> : (chatReports.data as {id:number;body:string;reports:number;created_at:string}[]).length ? (chatReports.data as {id:number;body:string;reports:number;created_at:string}[]).map(r=><div key={r.id} className="rounded-xl border border-navy-700 bg-navy-900 p-4"><p className="break-words">{r.body}</p><p className="text-sm text-ink-400">{r.reports} reports · {r.created_at}</p><form action={moderate}><button className="mt-2 rounded-lg border border-navy-700 px-3 py-2" name="chat" value={r.id}>Mark Reviewed</button></form></div>) : <p className="text-ink-400">No chat reports.</p>}
    </section>
    <section className="space-y-3"><h2 className="text-xl font-bold">Question Reports</h2>
      {!reports.data.length && <p className="text-ink-400">No pending reports.</p>}
      {reports.data.map(r => <div key={r.id} className="space-y-2 rounded-xl border border-navy-700 bg-navy-900 p-4">
        <Link href={'/admin/quiz/' + r.question_id + '/edit'} className="font-bold text-blue-400">Question #{r.question_id}</Link>
        <p>{r.reason} {r.note && '— ' + r.note}</p><time className="text-sm text-ink-400">{r.created_at}</time>
        <form action={moderate}><button name="report" value={r.id} className="rounded-lg border border-navy-700 px-3 py-2">Mark Resolved</button></form>
      </div>)}
    </section>
    <section className="space-y-3"><h2 className="text-xl font-bold">Account Deletion Requests</h2>
      <p className="text-ink-400">Review the account and its published content before processing. This deletes the shared website and mobile account, including hosted rooms. Review storage ownership, retained audit information and public author details separately. Administrator accounts require a separate process.</p>
      {!deletions.data.length && <p className="text-ink-400">No pending requests.</p>}
      {deletions.data.map(r => <form key={r.user_id} action={moderate} className="space-y-3 rounded-xl border border-navy-700 bg-navy-900 p-4">
        <p className="break-all font-mono">{r.user_id}</p><time className="text-sm text-ink-400">{r.requested_at}</time>
        <label className="flex gap-2"><input type="checkbox" name="confirm" value="yes" required /> I reviewed this request and understand deletion cannot be undone.</label>
        <button name="user" value={r.user_id} className="rounded-lg bg-red-700 px-3 py-2 font-semibold text-white">Permanently Delete Account</button>
      </form>)}
    </section>
  </div>
}

export default function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
    <h1 className="text-3xl font-bold">Mobile Support</h1>
    <Suspense fallback={<p>Loading support queue…</p>}><Queue searchParams={searchParams} /></Suspense>
  </main>
}
