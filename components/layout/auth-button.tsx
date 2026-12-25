import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/features/auth/actions'

// Reads the signed-in user. Rendered inside <Suspense> by the navbar.
export default async function AuthButton() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    const { data: isAdmin } = await supabase.rpc('is_admin')
    return (
      <div className="flex items-center gap-2">
        <Link href="/bookmarks" className="rounded-md px-2 py-2 text-ink-400 hover:bg-navy-800">Saved</Link>
        <Link href="/contributor" className="rounded-md px-2 py-2 text-blue-400 hover:bg-navy-800">Contributor</Link>
        {isAdmin === true && <Link href="/admin" className="rounded-md px-3 py-2 text-orange-400 hover:bg-navy-800">Admin</Link>}
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-navy-700 px-3 py-2 text-ink-400 transition hover:bg-navy-800 hover:text-white"
        >
          Sign out
        </button>
      </form>
      </div>
    )
  }

  return (
    <Link
      href="/login"
      className="rounded-md bg-blue-500 px-3 py-2 font-semibold text-white transition hover:bg-blue-400"
    >
      Sign in
    </Link>
  )
}
