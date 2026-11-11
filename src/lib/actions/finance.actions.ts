'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { desc, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { cashTransactions } from '@/lib/db/schema';
import { requireRoles, type RoleCode } from '@/lib/rbac';
import { recordCashTransactionSchema } from '@/lib/validation/finance.schema';
import type { ActionResponse } from '@/lib/actions/auth.actions';

const FINANCE_ROLES: RoleCode[] = ['ADMIN', 'TREASURER'];

// Kunci transaksi eksklusif level Postgres untuk menjaga urutan mutasi saldo kas.
const LEDGER_ADVISORY_LOCK_KEY = 918273;

export async function recordCashTransactionAction(
    _prev: ActionResponse | null,
    formData: FormData
): Promise<ActionResponse> {
    try {
        const operator = await requireRoles(FINANCE_ROLES);

        const rawMemberId = formData.get('memberId');
        const parsed = recordCashTransactionSchema.safeParse({
            type: formData.get('type'),
            memberId: typeof rawMemberId === 'string' ? rawMemberId : undefined,
            category: formData.get('category'),
            amount: formData.get('amount'),
            description: formData.get('description'),
        });

        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { type, memberId, category, amount, description } = parsed.data;

        await db.transaction(async (tx) => {
            // Serialisasi penuh seluruh mutasi kas, termasuk saat tabel masih kosong.
            await tx.execute(sql`SELECT pg_advisory_xact_lock(${LEDGER_ADVISORY_LOCK_KEY})`);

            const [latestTx] = await tx
                .select({ balanceAfter: cashTransactions.balanceAfter })
                .from(cashTransactions)
                .orderBy(desc(cashTransactions.transactionDate), desc(cashTransactions.id))
                .limit(1)
                .for('update');

            const balanceBefore = latestTx ? latestTx.balanceAfter : 0;
            const balanceAfter = type === 'IN' ? balanceBefore + amount : balanceBefore - amount;

            if (balanceAfter < 0) {
                throw new Error(
                    `Saldo kas tidak mencukupi (Saldo saat ini: Rp ${balanceBefore.toLocaleString('id-ID')}).`
                );
            }

            await tx.insert(cashTransactions).values({
                memberId: type === 'IN' ? (memberId ?? null) : null,
                recordedBy: operator.id,
                type,
                category,
                amount,
                balanceBefore,
                balanceAfter,
                description,
            });
        });

        revalidatePath('/finance/dues');
        revalidatePath('/finance/transactions');
        revalidatePath('/finance/ledger');

        return {
            success: true,
            message:
                type === 'IN'
                    ? `Pemasukan Rp ${amount.toLocaleString('id-ID')} berhasil dicatat.`
                    : `Pengeluaran Rp ${amount.toLocaleString('id-ID')} berhasil dicatat.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mencatat transaksi kas.',
        };
    }
}
