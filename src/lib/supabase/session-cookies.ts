export const REMEMBER_ME_COOKIE = 'sb-remember-me';

export function getSupabaseCookieOptions() {
  const domain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim() || undefined;
  return {
    path: '/',
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    ...(domain ? { domain } : {}),
  };
}

export function applyRememberMeLifetime<
  T extends {
    maxAge?: number;
    expires?: Date;
    path?: string;
    sameSite?: 'lax' | 'strict' | 'none' | boolean;
    secure?: boolean;
    domain?: string;
  },
>(options: T, rememberMe: boolean): T {
  const base = getSupabaseCookieOptions();
  const merged = { ...base, ...options };
  if (rememberMe) return merged;

  const sessionOptions = { ...merged };
  delete sessionOptions.maxAge;
  delete sessionOptions.expires;
  return sessionOptions;
}
