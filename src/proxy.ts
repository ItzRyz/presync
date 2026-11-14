// src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { env } from '@/env';
import {
    applyRememberMeLifetime,
    getSupabaseCookieOptions,
    REMEMBER_ME_COOKIE,
} from '@/lib/supabase/session-cookies';

const PUBLIC_ROUTES = ['/login', '/register', '/reset-password'];

export async function proxy(request: NextRequest) {
    let supabaseResponse = NextResponse.next({ request });
    const rememberMe = request.cookies.get(REMEMBER_ME_COOKIE)?.value !== 'session';

    const supabase = createServerClient(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            cookieOptions: getSupabaseCookieOptions(),
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
                    supabaseResponse = NextResponse.next({ request });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(
                            name,
                            value,
                            applyRememberMeLifetime(options, rememberMe)
                        )
                    );
                },
            },
        }
    );

    // Opsi 1A: Verifikasi signature JWT cookie secara lokal/stateless.
    // Jika token expired namun cookie auth masih ada, fallback ke getUser() untuk refresh cookie.
    const { data: claimsData } = await supabase.auth.getClaims();
    let isAuthenticated = Boolean(claimsData?.claims?.sub);

    if (!isAuthenticated) {
        const hasAuthCookie = request.cookies.getAll().some((c) => c.name.includes('auth-token'));
        if (hasAuthCookie) {
            const {
                data: { user },
            } = await supabase.auth.getUser();
            isAuthenticated = Boolean(user);
        }
    }

    const { pathname } = request.nextUrl;
    const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

    // Redirect ke /login jika belum login dan mencoba akses rute privat
    if (!isAuthenticated && !isPublicRoute) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        return NextResponse.redirect(url);
    }

    // Redirect ke /dashboard jika sudah login tapi membuka halaman login/register
    if (isAuthenticated && isPublicRoute) {
        const url = request.nextUrl.clone();
        url.pathname = '/dashboard';
        return NextResponse.redirect(url);
    }

    return supabaseResponse;
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
