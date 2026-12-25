import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { createAccount } from './accounts';
import * as schema from './db/schema';

// Database uji harus sudah berisi skema (bun run db:push). Semua perubahan di-rollback.
const url = process.env.TEST_DATABASE_URL;
const pool = new Pool({ connectionString: url });
after(() => pool.end());

test('akun undangan dibuat lengkap tanpa password', { skip: !url }, async () => {
    const done = new Error('rollback');
    await drizzle({ client: pool, schema })
        .transaction(async (tx) => {
            const userId = await createAccount(tx, {
                email: 'Uji-Akun@Test.Local',
                fullName: 'Uji Akun',
                roleIds: [],
            });
            const [account] = await tx
                .select()
                .from(schema.authAccounts)
                .where(eq(schema.authAccounts.userId, userId));
            assert.equal(account.password, null);

            const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId));
            assert.equal(user.email, 'uji-akun@test.local');
            assert.match(user.barcodeId, /^ISC\d{2}01\d{3,}$/);
            throw done;
        })
        .catch((err) => {
            if (err !== done) throw err;
        });
});
