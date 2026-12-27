import { Hono, type Context } from 'hono';
import { auth } from '@/lib/auth';
import {
    changeOwnPasswordSchema,
    forgotPasswordSchema,
    loginSchema,
    setPasswordSchema,
    updateOwnProfileSchema,
} from '@/lib/validation/auth.schema';
import { login } from '@/server/services/auth';
import { requestPasswordReset, setPasswordWithToken } from '@/server/services/password-links';
import { changeOwnPassword, updateOwnProfile } from '@/server/services/profile';
import { validate, type ApiEnv } from './context';

/** Meneruskan cookie sesi dari better-auth ke browser. */
function withCookies(c: Context, source: Headers | undefined) {
    for (const cookie of source?.getSetCookie() ?? []) c.header('set-cookie', cookie, { append: true });
}

export const authRoutes = new Hono<ApiEnv>()
    .post('/login', validate('json', loginSchema), async (c) => {
        const { result, headers } = await login(c.req.valid('json'), c.req.raw.headers);
        withCookies(c, headers);
        return c.json(result);
    })
    .post('/forgot-password', validate('json', forgotPasswordSchema), async (c) =>
        c.json(await requestPasswordReset(c.req.valid('json').email))
    )
    .post('/reset-password', validate('json', setPasswordSchema), async (c) =>
        c.json(await setPasswordWithToken(c.req.valid('json')))
    )
    .post('/logout', async (c) => {
        const { headers } = await auth.api.signOut({
            headers: c.req.raw.headers,
            returnHeaders: true,
        });
        withCookies(c, headers);
        // Foto anggota tidak boleh tertinggal di cache perangkat.
        c.header('clear-site-data', '"cache"');
        return c.json({ success: true, message: 'Anda sudah keluar.' });
    });

export const profileRoutes = new Hono<ApiEnv>()
    .patch('/', validate('json', updateOwnProfileSchema), async (c) =>
        c.json(await updateOwnProfile(c.var.user, c.req.valid('json')))
    )
    .post('/password', validate('json', changeOwnPasswordSchema), async (c) => {
        const { result, headers } = await changeOwnPassword(
            c.var.user,
            c.req.valid('json'),
            c.req.raw.headers
        );
        withCookies(c, headers);
        return c.json(result);
    });
