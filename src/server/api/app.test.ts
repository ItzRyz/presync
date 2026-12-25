import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { eq, inArray } from 'drizzle-orm';

// Memakai database uji yang sudah berisi skema dan seed, bukan database asli.
const url = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = url ?? 'postgres://test@127.0.0.1:1/test';
process.env.BETTER_AUTH_SECRET ??= 'x'.repeat(32);
process.env.NEXT_PUBLIC_APP_URL ??= 'http://localhost';

// Resend palsu: menyimpan email yang dikirim, tidak ada yang keluar dari komputer ini.
const outbox: { to: string; subject: string; text: string; html: string }[] = [];
const fakeResend = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
        const emails = JSON.parse(body);
        outbox.push(...emails);
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ data: emails.map(() => ({ id: 'uji' })) }));
    });
});
await new Promise<void>((resolve) => fakeResend.listen(0, '127.0.0.1', resolve));
after(() => fakeResend.close());
process.env.RESEND_BASE_URL = `http://127.0.0.1:${(fakeResend.address() as AddressInfo).port}`;
process.env.RESEND_API_KEY = 're_uji';
process.env.EMAIL_FROM = 'PreSync <uji@test.local>';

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

test('isi email meng-escape nama', async () => {
    const { renderEmail } = await import('@/lib/email');
    const { html } = renderEmail({ subject: 'Uji', paragraphs: ['Halo <img src=x onerror="a">'] });
    assert.ok(!html.includes('<img'));
});

describe('link password', { skip: !url }, () => {
    const email = 'uji-link@test.local';
    let userId = '';
    const cleanUp = async () => {
        const { db } = await import('@/lib/db');
        const { loginAttempts, users } = await import('@/lib/db/schema');
        await db.delete(users).where(eq(users.email, email));
        await db.delete(loginAttempts).where(inArray(loginAttempts.email, [email, `reset:${email}`]));
    };
    const login = (password: string) => call('/api/auth/login', 'POST', {}, { email, password });
    const setPassword = async (link: string, newPassword: string) => {
        const token = new URL(link).searchParams.get('token');
        const body = { token, newPassword, confirmPassword: newPassword };
        const response = await call('/api/auth/reset-password', 'POST', {}, body);
        return ((await response.json()) as { success: boolean }).success;
    };
    const waitForEmail = async (subject: RegExp) => {
        for (let i = 0; i < 50; i++) {
            const found = outbox.findLast((mail) => mail.to === email && subject.test(mail.subject));
            if (found) return found;
            await new Promise((resolve) => setTimeout(resolve, 40));
        }
        throw new Error(`Email ${subject} tidak terkirim`);
    };

    before(async () => {
        await cleanUp();
        const { db } = await import('@/lib/db');
        const { createAccount } = await import('@/lib/accounts');
        userId = await db.transaction((tx) =>
            createAccount(tx, { email, fullName: 'Uji Link', roleIds: [] })
        );
    });
    after(cleanUp);

    test('undangan sekali pakai, link lama hangus, dan sesi lama berakhir', async () => {
        const { createPasswordLink } = await import('@/server/services/password-links');
        assert.equal((await login('apa-saja')).headers.getSetCookie().length, 0);

        const old = await createPasswordLink(userId, 'invite');
        const link = await createPasswordLink(userId, 'invite');
        assert.equal(await setPassword(old, 'pertama-1'), false);
        assert.equal(await setPassword(link, 'pertama-1'), true);
        assert.equal(await setPassword(link, 'kedua-22'), false);
        await waitForEmail(/diganti/);

        const signedIn = await login('pertama-1');
        const cookie = signedIn.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
        assert.equal((await call('/api/profile', 'PATCH', { cookie }, {})).status, 400);

        assert.equal(await setPassword(await createPasswordLink(userId, 'reset'), 'ketiga-3'), true);
        assert.equal((await call('/api/profile', 'PATCH', { cookie }, {})).status, 401);
    });

    test('link kedaluwarsa dan akun nonaktif ditolak', async () => {
        const { db } = await import('@/lib/db');
        const { authVerifications, users } = await import('@/lib/db/schema');
        const { createPasswordLink } = await import('@/server/services/password-links');

        const expired = await createPasswordLink(userId, 'reset');
        await db
            .update(authVerifications)
            .set({ expiresAt: new Date(Date.now() - 1000) })
            .where(eq(authVerifications.value, userId));
        assert.equal(await setPassword(expired, 'keempat-4'), false);

        const link = await createPasswordLink(userId, 'reset');
        await db.update(users).set({ isActive: false }).where(eq(users.id, userId));
        assert.equal(await setPassword(link, 'keempat-4'), false);
        await db.update(users).set({ isActive: true }).where(eq(users.id, userId));
    });

    test('lupa password: balasan sama, email berisi link yang berfungsi, maksimal 3 kali', async () => {
        const request = async (address: string) =>
            (await call('/api/auth/forgot-password', 'POST', {}, { email: address })).text();
        const known = await request(email);
        assert.equal(known, await request('tidak-ada@test.local'));
        const mail = await waitForEmail(/Ganti password/);
        assert.equal(await setPassword(mail.text.match(/http\S+/)![0], 'kelima-5'), true);

        for (let i = 0; i < 5; i++) await request(email);
        await new Promise((resolve) => setTimeout(resolve, 400));
        const sent = outbox.filter((m) => m.to === email && /Ganti password/.test(m.subject));
        assert.equal(sent.length, 3);

        const { db } = await import('@/lib/db');
        const { loginAttempts } = await import('@/lib/db/schema');
        await db.delete(loginAttempts).where(eq(loginAttempts.email, 'reset:tidak-ada@test.local'));
    });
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
