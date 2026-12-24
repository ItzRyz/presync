import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { verifyPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { createAccount, setAccountPassword } from './accounts';
import * as schema from './db/schema';

// Database uji harus sudah berisi skema (bun run db:push). Semua perubahan di-rollback.
const url = process.env.TEST_DATABASE_URL;
const pool = new Pool({ connectionString: url });
after(() => pool.end());

test('reset password mengganti hash dan mengeluarkan semua sesi', { skip: !url }, async () => {
    const done = new Error('rollback');
    await drizzle({ client: pool, schema })
        .transaction(async (tx) => {
            const userId = await createAccount(tx, {
                email: 'Uji-Akun@Test.Local',
                fullName: 'Uji Akun',
                password: 'lama-123',
                roleIds: [],
            });
            await tx
                .insert(schema.authSessions)
                .values({ userId, token: userId, expiresAt: new Date(Date.now() + 60_000) });

            await setAccountPassword(tx, userId, 'baru-123');

            const [account] = await tx
                .select()
                .from(schema.authAccounts)
                .where(eq(schema.authAccounts.userId, userId));
            const hash = account.password!;
            assert.equal(await verifyPassword({ hash, password: 'baru-123' }), true);
            assert.equal(await verifyPassword({ hash, password: 'lama-123' }), false);

            const sessions = await tx
                .select()
                .from(schema.authSessions)
                .where(eq(schema.authSessions.userId, userId));
            assert.equal(sessions.length, 0);

            const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId));
            assert.equal(user.email, 'uji-akun@test.local');
            assert.match(user.barcodeId, /^ISC\d{2}01\d{3,}$/);
            throw done;
        })
        .catch((err) => {
            if (err !== done) throw err;
        });
});
