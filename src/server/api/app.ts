import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { UserError } from '@/lib/errors';
import { adminRoutes } from './admin';
import { authRoutes, profileRoutes } from './auth';
import { attendanceRoutes, classRoutes, sessionRoutes } from './classes';
import { requireLogin, requireSameOrigin, type ApiEnv } from './context';
import { financeRoutes } from './finance';
import { memberRoutes } from './members';

export const app = new Hono<ApiEnv>()
    .basePath('/api')
    .use(requireSameOrigin)
    .use(requireLogin)
    .route('/auth', authRoutes)
    .route('/profile', profileRoutes)
    .route('/classes', classRoutes)
    .route('/sessions', sessionRoutes)
    .route('/attendance', attendanceRoutes)
    .route('/members', memberRoutes)
    .route('/finance', financeRoutes)
    .route('/admin', adminRoutes);

export type AppType = typeof app;

app.notFound((c) => c.json({ success: false, message: 'Alamat API tidak ditemukan.' }, 404));

app.onError((error, c) => {
    if (error instanceof HTTPException) {
        return c.json({ success: false, message: error.message || 'Permintaan tidak valid.' }, error.status);
    }
    if (error instanceof UserError) {
        return c.json({ success: false, message: error.message }, 400);
    }
    console.error(`[API] ${c.req.method} ${c.req.path}`, error);
    return c.json({ success: false, message: 'Terjadi kesalahan sistem. Coba lagi.' }, 500);
});
