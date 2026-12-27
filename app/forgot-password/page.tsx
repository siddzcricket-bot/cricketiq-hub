import { ForgotPasswordForm } from '@/components/auth/recovery-form'

export const metadata = { title: 'Forgot password', robots: { index: false, follow: false } }
export default function Page() {
  return (
    <section className="px-4 py-12 sm:py-16">
      <ForgotPasswordForm />
    </section>
  )
}
