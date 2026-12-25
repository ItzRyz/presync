// src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';

const PUBLIC_ROUTES = ['/login', '/forgot-password', '/reset-password'];

export async function proxy(request: NextRequest) {
    // Sesi dicek ke database, bukan hanya cookie: sebagian halaman mengandalkan proxy ini.
    const { response: session, headers } = await auth.api.getSession({
        headers: request.headers,
        returnHeaders: true,
    });
    const isAuthenticated = Boolean(session?.user.isActive);

    const { pathname } = request.nextUrl;
    const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

    let response = NextResponse.next({ request });
    if (!isAuthenticated && !isPublicRoute) {
        response = NextResponse.redirect(new URL('/login', request.url));
    } else if (isAuthenticated && isPublicRoute && !pathname.startsWith('/reset-password')) {
        response = NextResponse.redirect(new URL('/dashboard', request.url));
    }

    // Teruskan perpanjangan atau penghapusan cookie sesi.
    for (const cookie of headers.getSetCookie()) {
        response.headers.append('set-cookie', cookie);
    }
    return response;
}

export const config = {
    // /api memeriksa sesinya sendiri, lihat src/server/api/context.ts.
    matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
