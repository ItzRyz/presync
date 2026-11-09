import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { applyRememberMeLifetime, REMEMBER_ME_COOKIE } from './session-cookies'

const REQUEST_PATH_HEADER = 'x-presync-path'

export async function updateSession(request: NextRequest) {
  request.headers.set(REQUEST_PATH_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`)
  let supabaseResponse = NextResponse.next({
    request,
  })
  const rememberMe = request.cookies.get(REMEMBER_ME_COOKIE)?.value !== 'session'

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, applyRememberMeLifetime(options, rememberMe))
          )
        },
      },
    }
  )

  await supabase.auth.getClaims()

  return supabaseResponse
}