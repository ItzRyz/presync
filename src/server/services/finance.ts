import { db } from '@/lib/db';
import { appendCashEntries } from '@/lib/db/cash-ledger';
import { recordAuditLog } from '@/lib/audit';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import type { RecordBatchDuesInput, RecordCashTransactionInput } from '@/lib/validation/finance.schema';
import type { ActionResponse, Actor } from './types';


export async function recordCashTransaction(
    operator: Actor,
    { type, memberId, category, amount, description }: RecordCashTransactionInput
): Promise<ActionResponse> {
    const activeSemester = await getActiveSemester();

    await db.transaction(async (tx) => {
        await appendCashEntries(tx, [
            {
                memberId: type === 'IN' ? (memberId ?? null) : null,
                recordedBy: operator.id,
                semesterId: activeSemester?.id ?? null,
                type,
                category,
                amount,
                description,
            },
        ]);
    });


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
}

export async function recordBatchDues(
    operator: Actor,
    input: RecordBatchDuesInput
): Promise<ActionResponse> {
    const uniqueMemberIds = Array.from(new Set(input.memberIds));
    const { category, description } = input;
    const activeSemester = await getActiveSemester();

    await db.transaction(async (tx) => {
        await appendCashEntries(
            tx,
            uniqueMemberIds.map((memberId) => ({
                memberId,
                recordedBy: operator.id,
                semesterId: activeSemester?.id ?? null,
                type: 'IN' as const,
                category,
                amount: input.amount,
                description,
            }))
        );
    });


    const totalAmount = input.amount * uniqueMemberIds.length;
    await recordAuditLog({
        actor: { id: operator.id, name: operator.fullName, email: operator.email },
        module: 'FINANCE',
        action: 'CREATE',
        entityType: 'cash_transaction_batch',
        summary: `Mencatat iuran kas massal untuk ${uniqueMemberIds.length} anggota (Total Rp ${totalAmount.toLocaleString('id-ID')})`,
        afterData: {
            memberCount: uniqueMemberIds.length,
            category,
            amountPerMember: input.amount,
            totalAmount,
            description,
        },
    });

    return {
        success: true,
        message: `Berhasil mencatat ${uniqueMemberIds.length} iuran anggota (Total +Rp ${totalAmount.toLocaleString('id-ID')}).`,
    };
}
