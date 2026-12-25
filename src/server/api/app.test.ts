import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { eq } from 'drizzle-orm';

// Memakai database uji yang sudah berisi skema dan seed, bukan database asli.
const url = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = url ?? 'postgres://test@127.0.0.1:1/test';
process.env.BETTER_AUTH_SECRET ??= 'x'.repeat(32);
process.env.NEXT_PUBLIC_APP_URL ??= 'http://localhost';

const { app } = await import('./app');
const { PUBLIC_PATHS } = await import('./context');

// Rute yang memang boleh dipakai semua anggota yang login.
const MEMBER_PATHS = ['/api/auth/logout', '/api/profile', '/api/profile/password'];

const routes = app.routes
    .filter((route) => route.method !== 'ALL' && !PUBLIC_PATHS.includes(route.path))
    .map(({ method, path }) => ({
        method,
        path,
        url: path.replace(':id', '7f0c1c5e-3f3b-4d7a-9a53-0c1f2f7b8a11'),
    }))
    .filter((a, i, all) => all.findIndex((b) => b.method === a.method && b.path === a.path) === i);

const call = (path: string, method: string, headers: Record<string, string> = {}, body?: unknown) =>
    app.request(path, {
        method,
        headers: { origin: 'http://localhost', 'content-type': 'application/json', ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

test('semua rute menolak permintaan tanpa login', async () => {
    assert.ok(routes.length > 35);
    for (const { method, url } of routes) {
        assert.equal((await call(url, method)).status, 401, `${method} ${url}`);
    }
});

test('perubahan data dari situs lain ditolak', async () => {
    for (const origin of ['https://jahat.example', 'null', '']) {
        assert.equal((await call('/api/auth/login', 'POST', { origin }, {})).status, 403);
    }
});

test('isi yang tidak valid dibalas dengan pesan, bukan error server', async () => {
    const response = await call('/api/auth/login', 'POST', {}, { email: 'bukan-email' });
    assert.equal(response.status, 400);
    assert.equal(((await response.json()) as { success: boolean }).success, false);
});

describe('sebagai anggota biasa', { skip: !url }, () => {
    const email = 'uji-api@test.local';
    const password = 'rahasia-uji';
    let cookie = '';
    const cleanUp = async () => {
        const { db } = await import('@/lib/db');
        const { loginAttempts, users } = await import('@/lib/db/schema');
        await db.delete(users).where(eq(users.email, email));
        await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
    };

    before(async () => {
        await cleanUp();
        const { db } = await import('@/lib/db');
        const { roles } = await import('@/lib/db/schema');
        const { createAccount } = await import('@/lib/accounts');
        const [member] = await db.select().from(roles).where(eq(roles.code, 'MEMBER'));
        await db.transaction((tx) =>
            createAccount(tx, { email, fullName: 'Uji Api', password, roleIds: [member.id] })
        );
        const response = await call('/api/auth/login', 'POST', {}, { email, password });
        assert.equal(response.status, 200);
        cookie = response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
        assert.ok(cookie);
    });
    after(cleanUp);

    test('semua rute pengelola ditolak', async () => {
        for (const { method, path, url } of routes) {
            if (MEMBER_PATHS.includes(path)) continue;
            assert.equal((await call(url, method, { cookie })).status, 403, `${method} ${path}`);
        }
    });

    test('ganti password memberi sesi baru dan logout mengakhirinya', async () => {
        const wrong = { currentPassword: 'salah', newPassword: 'baru-123', confirmPassword: 'baru-123' };
        const failed = await call('/api/profile/password', 'POST', { cookie }, wrong);
        assert.equal(((await failed.json()) as { success: boolean }).success, false);

        const changed = await call('/api/profile/password', 'POST', { cookie }, { ...wrong, currentPassword: password });
        assert.equal(((await changed.json()) as { success: boolean }).success, true);
        const oldCookie = cookie;
        cookie = changed.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
        assert.equal((await call('/api/profile', 'PATCH', { cookie: oldCookie }, {})).status, 401);
        assert.equal((await call('/api/profile', 'PATCH', { cookie }, { fullName: 'Nama Baru' })).status, 200);

        assert.equal((await call('/api/auth/logout', 'POST', { cookie })).status, 200);
        assert.equal((await call('/api/profile', 'PATCH', { cookie }, {})).status, 401);
    });
});
