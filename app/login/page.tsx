import AuthForm from '@/components/auth/auth-form'
import { signIn } from '@/features/auth/actions'

export const metadata = { title: 'Sign in' }

export default function LoginPage() {
  return (
    <div className="px-4 py-16">
      <h1 className="mb-8 text-center text-3xl font-bold">Sign in</h1>
      <AuthForm
        action={signIn}
        submitLabel="Sign in"
        switchHref="/signup"
        switchText="New here? Create an account"
      />
    </div>
  )
}