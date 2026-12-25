import { Suspense } from 'react'
import AuthForm from '@/components/auth/auth-form'
import { signIn } from '@/features/auth/actions'
import { safeRoomReturn } from '@/features/auth/room-return'

export const metadata={title:'Sign in'}
async function Content({searchParams}:{searchParams:Promise<{next?:string}>}){
  const next=safeRoomReturn((await searchParams).next)
  return <div className="px-4 py-16"><h1 className="mb-8 text-center text-3xl font-bold">Sign in</h1><AuthForm action={signIn} returnTo={next} submitLabel="Sign in" switchHref={'/signup'+(next!=='/'?'?next='+encodeURIComponent(next):'')} switchText="New here? Create an account"/></div>
}
export default function LoginPage({searchParams}:{searchParams:Promise<{next?:string}>}){
  return <Suspense fallback={<p className="p-10 text-center text-ink-400">Loading sign in…</p>}><Content searchParams={searchParams}/></Suspense>
}
