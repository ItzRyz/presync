import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { asc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { appendCashEntries, type DbTransaction } from './cash-ledger';
import * as schema from './schema';

const url = process.env.TEST_DATABASE_URL;
const pool = new Pool({ connectionString: url });
after(() => pool.end());

/** Tabel TEMP menutupi tabel asli dan selalu di-rollback, jadi data nyata tidak tersentuh. */
async function withTempLedger(run: (tx: DbTransaction) => Promise<void>) {
    const done = new Error('rollback');
    await drizzle({ client: pool, schema })
        .transaction(async (tx) => {
            await tx.execute(sql`
                CREATE TEMP TABLE cash_transactions (
                    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                    seq serial NOT NULL,
                    member_id uuid, recorded_by uuid, semester_id uuid,
                    type text, category text, amount int,
                    balance_before int, balance_after int, description text,
                    transaction_date timestamptz NOT NULL DEFAULT now()
                ) ON COMMIT DROP`);
            await run(tx);
            throw done;
        })
        .catch((err) => {
            if (err !== done) throw err;
        });
}

const entry = (type: 'IN' | 'OUT', amount: number) => ({
    type,
    amount,
    category: 'Tes',
    description: 'Tes',
    recordedBy: '00000000-0000-0000-0000-000000000001',
});

test('transaksi setelah iuran massal melanjutkan saldo terakhir', { skip: !url }, () =>
    withTempLedger(async (tx) => {
        await appendCashEntries(tx, Array.from({ length: 30 }, () => entry('IN', 10_000)));
        await appendCashEntries(tx, [entry('OUT', 50_000)]);

        const rows = await tx
            .select()
            .from(schema.cashTransactions)
            .orderBy(asc(schema.cashTransactions.seq));
        assert.equal(rows.length, 31);
        assert.equal(rows[30].balanceBefore, 300_000);
        assert.equal(rows[30].balanceAfter, 250_000);
        rows.slice(1).forEach((row, i) => assert.equal(row.balanceBefore, rows[i].balanceAfter));
    })
);

test('pengeluaran melebihi saldo ditolak', { skip: !url }, () =>
    withTempLedger(async (tx) => {
        await appendCashEntries(tx, [entry('IN', 10_000)]);
        await assert.rejects(appendCashEntries(tx, [entry('OUT', 10_001)]), /Saldo kas tidak mencukupi/);
    })
);
