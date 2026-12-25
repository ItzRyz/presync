import { zValidator } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { z, type ZodType } from 'zod';
import { findSessionUser, hasAnyRole, type RoleCode } from '@/lib/rbac';
import type { Actor } from '@/server/services/types';

export type ApiEnv = { Variables: { user: Actor } };

/** Rute yang boleh dipanggil tanpa login. Semua rute lain otomatis wajib login. */
export const PUBLIC_PATHS = [
    '/api/auth/login',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
];

/** Menolak permintaan dari situs lain (CSRF). Server action melakukannya otomatis, API tidak. */
export const requireSameOrigin = createMiddleware(async (c, next) => {
    if (!['GET', 'HEAD'].includes(c.req.method)) {
        const origin = c.req.header('origin');
        const host = c.req.header('x-forwarded-host') ?? new URL(c.req.url).host;
        if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
            throw new HTTPException(403, { message: 'Permintaan dari situs lain ditolak.' });
        }
    }
    await next();
});

export const requireLogin = createMiddleware<ApiEnv>(async (c, next) => {
    if (!PUBLIC_PATHS.includes(c.req.path)) {
        const user = await findSessionUser(c.req.raw.headers);
        if (!user) {
            throw new HTTPException(401, { message: 'Sesi berakhir. Silakan masuk kembali.' });
        }
        c.set('user', user);
    }
    await next();
});

export const allow = (...roles: RoleCode[]) =>
    createMiddleware<ApiEnv>(async (c, next) => {
        if (!hasAnyRole(c.var.user.roles, roles)) {
            throw new HTTPException(403, { message: 'Anda tidak memiliki akses untuk tindakan ini.' });
        }
        await next();
    });

export const validate = <T extends ZodType, Target extends keyof ValidationTargets>(
    target: Target,
    schema: T
) =>
    zValidator(target, schema, (result) => {
        if (!result.success) {
            throw new HTTPException(400, { message: result.error.issues[0].message });
        }
    });

export const idParam = validate('param', z.object({ id: z.uuid({ message: 'ID tidak valid' }) }));
