import AuthForm from '@/components/auth/auth-form'
import { signUp } from '@/features/auth/actions'

export const metadata = { title: 'Create account' }

export default function SignUpPage() {
  return (
    <div className="px-4 py-16">
      <h1 className="mb-8 text-center text-3xl font-bold">Create account</h1>
      <AuthForm
        action={signUp}
        submitLabel="Create account"
        switchHref="/login"
        switchText="Already have an account? Sign in"
        newPassword
      />
    </div>
  )
}