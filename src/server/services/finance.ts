import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { duesMonths, semesters, users } from '@/lib/db/schema';
import { monthsBetween } from '@/lib/dues';
import { sendEmails } from '@/lib/email';
import { appendCashEntries } from '@/lib/db/cash-ledger';
import { recordAuditLog } from '@/lib/audit';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import type {
    RecordBatchDuesInput,
    RecordCashTransactionInput,
    SetDuesChargesInput,
} from '@/lib/validation/finance.schema';
import type { ActionResponse, Actor } from './types';


/** Mengirim bukti bayar setelah transaksi tersimpan, lalu melaporkan hasilnya untuk bendahara. */
async function sendReceipts(
    memberIds: string[],
    payment: { category: string; amount: number; description: string }
): Promise<string> {
    const members = await db
        .select({ fullName: users.fullName, email: users.email })
        .from(users)
        .where(inArray(users.id, memberIds));
    const date = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeZone: 'Asia/Jakarta',
    }).format(new Date());
    const sent = await sendEmails(
        members.map((member) => ({
            to: member.email,
            subject: 'Bukti pembayaran kas ISC',
            paragraphs: [
                `Halo ${member.fullName},`,
                `Pembayaran Anda sebesar Rp ${payment.amount.toLocaleString('id-ID')} sudah dicatat pada ${date}.`,
                `Kategori: ${payment.category}. Keterangan: ${payment.description}.`,
            ],
        }))
    );
    return sent === members.length
        ? ` Bukti dikirim ke ${sent} anggota.`
        : ` Bukti hanya terkirim ke ${sent} dari ${members.length} anggota.`;
}

export async function recordCashTransaction(
    operator: Actor,
    { type, memberId, category, amount, description, sendReceipt }: RecordCashTransactionInput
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

    const receipt =
        sendReceipt && type === 'IN' && memberId
            ? await sendReceipts([memberId], { category, amount, description })
            : '';

    return {
        success: true,
        message:
            type === 'IN'
                ? `Pemasukan Rp ${amount.toLocaleString('id-ID')} berhasil dicatat.${receipt}`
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

    const receipt = input.sendReceipt
        ? await sendReceipts(uniqueMemberIds, { category, amount: input.amount, description })
        : '';

    return {
        success: true,
        message: `Berhasil mencatat ${uniqueMemberIds.length} iuran anggota (Total +Rp ${totalAmount.toLocaleString('id-ID')}).${receipt}`,
    };
}

/** Mengganti tarif semua bulan dalam satu semester; bulan yang tidak dikirim menjadi tidak ditagih. */
export async function setDuesCharges(
    operator: Actor,
    { semesterId, charges }: SetDuesChargesInput
): Promise<ActionResponse> {
    const [semester] = await db.select().from(semesters).where(eq(semesters.id, semesterId)).limit(1);
    if (!semester) return { success: false, message: 'Semester tidak ditemukan.' };

    const months = monthsBetween(semester.startDate, semester.endDate);
    if (charges.some((c) => !months.includes(c.month))) {
        return { success: false, message: 'Ada bulan di luar semester ini. Muat ulang halaman, lalu coba lagi.' };
    }

    const before = await db.transaction(async (tx) => {
        const previous = await tx
            .select()
            .from(duesMonths)
            .where(inArray(duesMonths.month, months))
            .orderBy(asc(duesMonths.month))
            .for('update');
        await tx.delete(duesMonths).where(inArray(duesMonths.month, months));
        if (charges.length > 0) await tx.insert(duesMonths).values(charges);
        return previous;
    });

    await recordAuditLog({
        actor: { id: operator.id, name: operator.fullName, email: operator.email },
        module: 'FINANCE',
        action: 'UPDATE',
        entityType: 'dues_charges',
        entityId: semesterId,
        summary: `Mengubah tarif iuran semester "${semester.name}" (${charges.length} bulan ditagih)`,
        beforeData: { charges: before },
        afterData: { charges },
    });

    return { success: true, message: `Tarif iuran ${semester.name} disimpan.` };
}
