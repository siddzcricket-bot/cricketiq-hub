import { createBrowserClient } from '@supabase/ssr'

// Supabase Realtime and snapshot reads use the same cookie-backed session.
export function createBrowserSupabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  )
}
