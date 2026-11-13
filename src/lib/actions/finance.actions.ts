'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { desc, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { cashTransactions } from '@/lib/db/schema';
import { requireRoles, type RoleCode } from '@/lib/rbac';
import { recordAuditLog } from '@/lib/audit';
import { getActiveSemester } from '@/lib/db/queries/semesters';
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
        const activeSemester = await getActiveSemester();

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
                semesterId: activeSemester?.id ?? null,
                type,
                category,
                amount,
                balanceBefore,
                balanceAfter,
                description,
            });
        });

        revalidatePath('/finance');
        revalidatePath('/finance/dues');
        revalidatePath('/finance/transactions');
        revalidatePath('/finance/ledger');
        revalidatePath('/dashboard');

        await recordAuditLog({
            actor: { id: operator.id, name: operator.fullName, email: operator.email },
            module: 'FINANCE',
            action: 'CREATE',
            entityType: 'cash_transaction',
            summary:
                type === 'IN'
                    ? `Mencatat pemasukan kas Rp ${amount.toLocaleString('id-ID')} (${category})`
                    : `Mencatat pengeluaran kas Rp ${amount.toLocaleString('id-ID')} (${category})`,
            afterData: {
                type,
                memberId: type === 'IN' ? (memberId ?? null) : null,
                category,
                amount,
                description,
            },
        });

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

export async function recordBatchDuesAction(input: {
    memberIds: string[];
    category: string;
    amount: number;
    description: string;
}): Promise<ActionResponse> {
    try {
        const operator = await requireRoles(FINANCE_ROLES);

        const uniqueMemberIds = Array.from(new Set(input.memberIds)).filter(Boolean);
        if (uniqueMemberIds.length === 0) {
            return { success: false, message: 'Pilih minimal satu anggota untuk input massal.' };
        }
        if (!Number.isInteger(input.amount) || input.amount <= 0) {
            return { success: false, message: 'Nominal iuran harus bilangan bulat positif.' };
        }
        const description = input.description.trim();
        if (description.length < 3) {
            return { success: false, message: 'Keterangan transaksi minimal 3 karakter.' };
        }

        const activeSemester = await getActiveSemester();

        await db.transaction(async (tx) => {
            await tx.execute(sql`SELECT pg_advisory_xact_lock(${LEDGER_ADVISORY_LOCK_KEY})`);

            const [latestTx] = await tx
                .select({ balanceAfter: cashTransactions.balanceAfter })
                .from(cashTransactions)
                .orderBy(desc(cashTransactions.transactionDate), desc(cashTransactions.id))
                .limit(1)
                .for('update');

            let runningBalance = latestTx ? latestTx.balanceAfter : 0;

            for (const memberId of uniqueMemberIds) {
                const balanceBefore = runningBalance;
                const balanceAfter = balanceBefore + input.amount;
                runningBalance = balanceAfter;

                await tx.insert(cashTransactions).values({
                    memberId,
                    recordedBy: operator.id,
                    semesterId: activeSemester?.id ?? null,
                    type: 'IN',
                    category: input.category || 'Iuran Kas Rutin',
                    amount: input.amount,
                    balanceBefore,
                    balanceAfter,
                    description,
                });
            }
        });

        revalidatePath('/finance');
        revalidatePath('/finance/dues');
        revalidatePath('/finance/transactions');
        revalidatePath('/finance/ledger');
        revalidatePath('/dashboard');

        const totalAmount = input.amount * uniqueMemberIds.length;
        await recordAuditLog({
            actor: { id: operator.id, name: operator.fullName, email: operator.email },
            module: 'FINANCE',
            action: 'CREATE',
            entityType: 'cash_transaction_batch',
            summary: `Mencatat iuran kas massal untuk ${uniqueMemberIds.length} anggota (Total Rp ${totalAmount.toLocaleString('id-ID')})`,
            afterData: {
                memberCount: uniqueMemberIds.length,
                category: input.category || 'Iuran Kas Rutin',
                amountPerMember: input.amount,
                totalAmount,
                description,
            },
        });

        return {
            success: true,
            message: `Berhasil mencatat ${uniqueMemberIds.length} iuran anggota (Total +Rp ${totalAmount.toLocaleString('id-ID')}).`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mencatat iuran massal.',
        };
    }
}
