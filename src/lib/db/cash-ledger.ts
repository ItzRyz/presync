import { UserError } from '@/lib/errors';
import { desc, sql } from 'drizzle-orm';
import type { db } from './client';
import { cashTransactions } from './schema';

export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type NewCashEntry = Omit<
    typeof cashTransactions.$inferInsert,
    'id' | 'seq' | 'balanceBefore' | 'balanceAfter' | 'transactionDate'
>;

// Kunci transaksi eksklusif level Postgres untuk menjaga urutan mutasi saldo kas.
const LEDGER_ADVISORY_LOCK_KEY = 918273;

/** Wajib dipanggil sebelum membaca atau mengubah saldo berjalan. */
export async function lockCashLedger(tx: DbTransaction) {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${LEDGER_ADVISORY_LOCK_KEY})`);
}

/** Menambahkan mutasi kas secara berurutan, melanjutkan saldo dari entri terakhir. */
export async function appendCashEntries(tx: DbTransaction, entries: NewCashEntry[]) {
    await lockCashLedger(tx);

    // Urut berdasarkan seq: transaction_date bernilai sama untuk semua baris dalam satu transaksi DB.
    const [latest] = await tx
        .select({ balanceAfter: cashTransactions.balanceAfter })
        .from(cashTransactions)
        .orderBy(desc(cashTransactions.seq))
        .limit(1);

    let balance = latest?.balanceAfter ?? 0;
    for (const entry of entries) {
        const balanceBefore = balance;
        balance += entry.type === 'IN' ? entry.amount : -entry.amount;
        if (balance < 0) {
            throw new UserError(
                `Saldo kas tidak mencukupi (Saldo saat ini: Rp ${balanceBefore.toLocaleString('id-ID')}).`
            );
        }
        await tx.insert(cashTransactions).values({ ...entry, balanceBefore, balanceAfter: balance });
    }
}
