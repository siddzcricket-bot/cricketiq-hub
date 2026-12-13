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
    return (
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-navy-700 px-3 py-2 text-ink-400 transition hover:bg-navy-800 hover:text-white"
        >
          Sign out
        </button>
      </form>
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