import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { updateUser } from '@/features/contributor/actions'
import { panel, field, button, primary, Metric } from '@/components/auction/ui'
import ConfirmButton from '@/components/admin/confirm-button'
async function Users({
  params,
}: {
  params: Promise<{ q?: string; role?: string; active?: string; page?: string }>
}) {
  const { supabase: s, user } = await requireAdmin(),
    p = await params,
    q = (p.q ?? '')
      .slice(0, 100)
      .replace(/[%_,()*]/g, ' ')
      .trim(),
    role = p.role ?? '',
    active = p.active ?? '',
    page = Math.max(1, Math.min(10000, Number(p.page) || 1)),
    limit = 25
  let query = s
    .from('editorial_users')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1)
  if (q) query = query.ilike('display_name', '%' + q + '%')
  if (active === 'true' || active === 'false') query = query.eq('is_active', active === 'true')
  if (['user', 'contributor', 'admin'].includes(role)) query = query.eq('effective_role', role)
  const [rows, total, admins, contributors, inactive] = await Promise.all([
    query,
    s.from('profiles').select('id', { count: 'exact', head: true }),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin'),
    s
      .from('contributor_access')
      .select('user_id', { count: 'exact', head: true })
      .eq('status', 'approved'),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', false),
  ])
  if (rows.error) throw Error(rows.error.message)
  const href = (n: number) =>
    '/admin/users?' + new URLSearchParams({ q, role, active, page: String(n) })
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-black">Users and roles</h1>
        <p className="text-ink-400">
          Manage account availability and editorial access. Contributor access requires an
          application; room roles are managed inside individual rooms.
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric label="Accounts" value={total.count ?? 0} />
        <Metric label="Admins" value={admins.count ?? 0} />
        <Metric label="Approved contributors" value={contributors.count ?? 0} />
        <Metric label="Inactive" value={inactive.count ?? 0} />
      </div>
      <form className={panel + ' flex flex-wrap gap-2'}>
        <input name="q" placeholder="Search display name" defaultValue={q} className={field} />
        <select name="role" defaultValue={role} className={field}>
          <option value="">All roles</option>
          <option value="user">User</option>
          <option value="contributor">Contributor</option>
          <option value="admin">Admin</option>
        </select>
        <select name="active" className={field} defaultValue={active}>
          <option value="">All accounts</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        <button className={primary}>Filter</button>
      </form>
      <div className={panel + ' overflow-x-auto'}>
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-800 text-ink-400">
            <tr>
              {['User', 'Role / status', 'Joined', 'Manage account'].map((x) => (
                <th key={x} className="p-3">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.data?.map((u) => {
              const current = u.effective_role
              return (
                <tr className="border-b border-navy-700" key={u.id}>
                  <td className="p-3 font-semibold">
                    {u.display_name ?? 'Unnamed'}
                    {u.id === user.id && ' (You)'}
                    <p className="text-xs text-ink-400">{u.id}</p>
                  </td>
                  <td className="p-3 capitalize">
                    {current} ·{' '}
                    <span className={u.is_active ? 'text-status-success' : 'text-status-error'}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                    {u.contributor_status && (
                      <p className="text-xs text-ink-400">Application: {u.contributor_status}</p>
                    )}
                  </td>
                  <td className="p-3">
                    {new Date(u.created_at).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </td>
                  <td className="p-3">
                    {u.id !== user.id ? (
                      <form action={updateUser} className="flex flex-wrap gap-2">
                        <input type="hidden" name="user" value={u.id} />
                        <select
                          name="role"
                          aria-label="Role"
                          defaultValue={current}
                          className={field}
                        >
                          <option value="user">User</option>
                          <option value="contributor">Contributor</option>
                          <option value="admin">Admin</option>
                        </select>
                        <select
                          name="active"
                          aria-label="Account status"
                          defaultValue={String(u.is_active)}
                          className={field}
                        >
                          <option value="true">Active</option>
                          <option value="false">Inactive</option>
                        </select>
                        <ConfirmButton
                          className={button}
                          message="Apply role and account changes? This can grant administrative powers or remove contributor access."
                        >
                          Apply
                        </ConfirmButton>
                      </form>
                    ) : (
                      <span className="text-ink-400">Protected</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between">
        {page > 1 ? (
          <Link className={button} href={href(page - 1)}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span>
          {rows.count ?? 0} users · Page {page}
        </span>
        {page * limit < (rows.count ?? 0) && (
          <Link className={button} href={href(page + 1)}>
            Next
          </Link>
        )}
      </div>
    </div>
  )
}
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; active?: string; page?: string }>
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-5">
      <Link href="/admin">← Dashboard</Link>
      <Suspense fallback="Loading users…">
        <Users params={searchParams} />
      </Suspense>
    </main>
  )
}
