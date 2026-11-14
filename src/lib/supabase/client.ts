import { env } from '@/env'
import { createBrowserClient } from '@supabase/ssr'
import { getSupabaseCookieOptions } from './session-cookies'

export function createClient() {
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: getSupabaseCookieOptions(),
    }
  )
}
