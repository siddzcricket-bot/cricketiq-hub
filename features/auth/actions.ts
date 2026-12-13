export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password } = readCredentials(formData)

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    if (error.code === 'email_not_confirmed') {
      return { error: 'Please confirm your email first. Check your inbox for the link.' }
    }
    // Same message for wrong email or password, so the form doesn't reveal which accounts exist.
    return { error: 'Email or password is incorrect.' }
  }

  redirect('/')
}