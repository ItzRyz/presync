// src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { env } from '@/env';
import { applyRememberMeLifetime, REMEMBER_ME_COOKIE } from '@/lib/supabase/session-cookies';

const PUBLIC_ROUTES = ['/login', '/register', '/reset-password'];

export async function proxy(request: NextRequest) {
    let supabaseResponse = NextResponse.next({ request });
    const rememberMe = request.cookies.get(REMEMBER_ME_COOKIE)?.value !== 'session';

    const supabase = createServerClient(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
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

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const { pathname } = request.nextUrl;
    const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

    // Redirect ke /login jika belum login dan mencoba akses rute privat
    if (!user && !isPublicRoute) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        return NextResponse.redirect(url);
    }

    // Redirect ke /dashboard jika sudah login tapi membuka halaman login/register
    if (user && isPublicRoute) {
        const url = request.nextUrl.clone();
        url.pathname = '/dashboard';
        return NextResponse.redirect(url);
    }

    return supabaseResponse;
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
