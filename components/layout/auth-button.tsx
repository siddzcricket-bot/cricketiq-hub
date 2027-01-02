import AdminNotificationBell from './admin-notification-bell'
import Link from 'next/link'
import { UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/features/auth/actions'

export default async function AuthButton() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const [admin, contributor] = user
    ? await Promise.all([supabase.rpc('is_admin'), supabase.rpc('is_contributor')])
    : []

  return (
    <>
      {!user && (
        <Link href="/login" className="cricket-nav-link cricket-nav-sign-in">
          Sign in
        </Link>
      )}
      {contributor?.data === true && (
        <Link href="/contributor" className="cricket-nav-link cricket-nav-contributor">
          Contributor
        </Link>
      )}
      {admin?.data === true && (
        <Link href="/admin" className="cricket-nav-link cricket-nav-admin">
          Admin
        </Link>
      )}
      {admin?.data === true && <AdminNotificationBell/>}
      {user && <Link href="/profile" className="cricket-nav-avatar" aria-label="My Profile" title="My Profile"><UserRound size={19}/></Link>}
      <div className="cricket-nav-account">
        <Link href="/download" className="cricket-nav-link">
          Download Quiz App
        </Link>
        {user && (
          <Link href="/profile" className="cricket-nav-link">
            My profile
          </Link>
        )}
        {user && (
          <Link href="/bookmarks" className="cricket-nav-link">
            Saved articles
          </Link>
        )}
        {contributor?.data !== true && (
          <Link href="/contributor" className="cricket-nav-link">
            Write for us
          </Link>
        )}
        <Link href="/about-us" className="cricket-nav-link">
          About us
        </Link>
        <Link href="/contact-us" className="cricket-nav-link">
          Contact us
        </Link>
        {user ? (
          <form action={signOut}>
            <button type="submit" className="cricket-nav-link cricket-nav-sign-out">
              Sign Out
            </button>
          </form>
        ) : (
          <Link href="/signup" className="cricket-nav-link">
            Create account
          </Link>
        )}
      </div>
    </>
  )
}
