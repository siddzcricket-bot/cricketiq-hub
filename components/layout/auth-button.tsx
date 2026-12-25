import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/features/auth/actions'

// Reads the signed-in user. Rendered inside <Suspense> by the navbar.
export default async function AuthButton() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return <Link href="/login" className="cricket-nav-link cricket-nav-sign-in">Sign in</Link>
  }

  const { data: isAdmin } = await supabase.rpc('is_admin')

  return (
    <div className="cricket-nav-account">
      <Link href="/bookmarks" className="cricket-nav-link">Saved</Link>
      <Link href="/contributor" className="cricket-nav-link cricket-nav-contributor">Contributor</Link>
      {isAdmin === true && (
        <Link href="/admin" className="cricket-nav-link cricket-nav-admin">Admin</Link>
      )}
      <form action={signOut}>
        <button type="submit" className="cricket-nav-link cricket-nav-sign-out">Sign out</button>
      </form>
    </div>
  )
}
