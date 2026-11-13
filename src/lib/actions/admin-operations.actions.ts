'use server';

import { revalidatePath } from 'next/cache';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
    attendances,
    cashTransactions,
    classes,
    classSessions,
    divisions,
    users,
} from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import {
    createDivisionSchema,
    deleteAttendanceAdminSchema,
    deleteCashTransactionAdminSchema,
    deleteClassAdminSchema,
    deleteDivisionSchema,
    deleteSessionAdminSchema,
    updateAttendanceStatusAdminSchema,
    updateDivisionSchema,
    type CreateDivisionInput,
    type UpdateAttendanceStatusAdminInput,
    type UpdateDivisionInput,
} from '@/lib/validation/admin.schema';

type ActionResponse = {
    success: boolean;
    message: string;
};

// =========================================================
// 1. CRUD DIVISI
// =========================================================

export async function createDivisionAction(input: CreateDivisionInput): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = createDivisionSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { code, prefixCode, name, description } = parsed.data;

        const existing = await db
            .select({ id: divisions.id, code: divisions.code, prefixCode: divisions.prefixCode, name: divisions.name })
            .from(divisions)
            .where(
                sql`${divisions.code} = ${code} OR ${divisions.prefixCode} = ${prefixCode} OR ${divisions.name} = ${name}`
            )
            .limit(1);

        if (existing.length > 0) {
            return {
                success: false,
                message: 'Kode divisi, prefix barcode 2-digit, atau nama divisi sudah digunakan.',
            };
        }

        await db.insert(divisions).values({
            code,
            prefixCode,
            name,
            description: description || null,
        });

        revalidatePath('/admin/divisions');
        revalidatePath('/admin/users');
        revalidatePath('/admin');
        revalidatePath('/classes');
        return { success: true, message: `Divisi "${name}" berhasil ditambahkan.` };
    } catch (err) {
        console.error('createDivisionAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal membuat divisi.',
        };
    }
}

export async function updateDivisionAction(input: UpdateDivisionInput): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = updateDivisionSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { divisionId, prefixCode, name, description } = parsed.data;

        const conflict = await db
            .select({ id: divisions.id })
            .from(divisions)
            .where(
                sql`(${divisions.prefixCode} = ${prefixCode} OR ${divisions.name} = ${name}) AND ${divisions.id} != ${divisionId}`
            )
            .limit(1);

        if (conflict.length > 0) {
            return {
                success: false,
                message: 'Prefix barcode atau nama divisi sudah dipakai oleh divisi lain.',
            };
        }

        await db
            .update(divisions)
            .set({
                prefixCode,
                name,
                description: description || null,
            })
            .where(eq(divisions.id, divisionId));

        revalidatePath('/admin/divisions');
        revalidatePath('/admin/users');
        revalidatePath('/admin');
        revalidatePath('/classes');
        return { success: true, message: 'Data divisi berhasil diperbarui.' };
    } catch (err) {
        console.error('updateDivisionAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal memperbarui divisi.',
        };
    }
}

export async function deleteDivisionAction(divisionId: string): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = deleteDivisionSchema.safeParse({ divisionId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [linkedUsers, linkedClasses] = await Promise.all([
            db.select({ id: users.id }).from(users).where(eq(users.divisionId, divisionId)).limit(1),
            db.select({ id: classes.id }).from(classes).where(eq(classes.divisionId, divisionId)).limit(1),
        ]);

        if (linkedClasses.length > 0) {
            return {
                success: false,
                message: 'Divisi tidak dapat dihapus karena masih memiliki jadwal kelas terkait.',
            };
        }

        if (linkedUsers.length > 0) {
            return {
                success: false,
                message: 'Divisi tidak dapat dihapus karena masih ada anggota yang terdaftar di divisi ini.',
            };
        }

        await db.delete(divisions).where(eq(divisions.id, divisionId));

        revalidatePath('/admin/divisions');
        revalidatePath('/admin/users');
        revalidatePath('/admin');
        return { success: true, message: 'Divisi berhasil dihapus.' };
    } catch (err) {
        console.error('deleteDivisionAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus divisi.',
        };
    }
}

// =========================================================
// 2. KONTROL PENUH KELAS & SESI (ADMIN)
// =========================================================

export async function deleteClassAdminAction(classId: string): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = deleteClassAdminSchema.safeParse({ classId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(classes).where(eq(classes.id, classId));

        revalidatePath('/admin/operations');
        revalidatePath('/admin');
        revalidatePath('/classes');
        revalidatePath('/dashboard');
        return { success: true, message: 'Kelas dan seluruh sesi terkait berhasil dihapus.' };
    } catch (err) {
        console.error('deleteClassAdminAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus kelas.',
        };
    }
}

export async function deleteSessionAdminAction(sessionId: string): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = deleteSessionAdminSchema.safeParse({ sessionId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(classSessions).where(eq(classSessions.id, sessionId));

        revalidatePath('/admin/operations');
        revalidatePath('/admin');
        revalidatePath('/classes');
        revalidatePath('/dashboard');
        return { success: true, message: 'Sesi pertemuan dan catatan absensinya berhasil dihapus.' };
    } catch (err) {
        console.error('deleteSessionAdminAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus sesi.',
        };
    }
}

// =========================================================
// 3. KOREKSI PRESENSI (ADMIN)
// =========================================================

export async function updateAttendanceStatusAdminAction(
    input: UpdateAttendanceStatusAdminInput
): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = updateAttendanceStatusAdminSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db
            .update(attendances)
            .set({ status: parsed.data.status })
            .where(eq(attendances.id, parsed.data.attendanceId));

        revalidatePath('/admin/operations');
        revalidatePath('/attendance/history');
        revalidatePath('/dashboard');
        return { success: true, message: 'Status presensi berhasil dikoreksi.' };
    } catch (err) {
        console.error('updateAttendanceStatusAdminAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal mengoreksi status presensi.',
        };
    }
}

export async function deleteAttendanceAdminAction(attendanceId: string): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = deleteAttendanceAdminSchema.safeParse({ attendanceId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(attendances).where(eq(attendances.id, attendanceId));

        revalidatePath('/admin/operations');
        revalidatePath('/attendance/history');
        revalidatePath('/dashboard');
        return { success: true, message: 'Catatan presensi berhasil dihapus.' };
    } catch (err) {
        console.error('deleteAttendanceAdminAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus presensi.',
        };
    }
}

// =========================================================
// 4. KOREKSI TRANSAKSI KAS & REKALKULASI SALDO (ADMIN)
// =========================================================

export async function deleteCashTransactionAdminAction(
    transactionId: string
): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = deleteCashTransactionAdminSchema.safeParse({ transactionId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.transaction(async (tx) => {
            await tx.delete(cashTransactions).where(eq(cashTransactions.id, transactionId));

            // Rekalkulasi balance_before dan balance_after secara berurutan kronologis
            const remaining = await tx
                .select({
                    id: cashTransactions.id,
                    type: cashTransactions.type,
                    amount: cashTransactions.amount,
                })
                .from(cashTransactions)
                .orderBy(asc(cashTransactions.transactionDate), asc(cashTransactions.id));

            let runningBalance = 0;
            for (const item of remaining) {
                const before = runningBalance;
                const after = item.type === 'IN' ? before + item.amount : before - item.amount;
                runningBalance = after;

                await tx
                    .update(cashTransactions)
                    .set({ balanceBefore: before, balanceAfter: after })
                    .where(eq(cashTransactions.id, item.id));
            }
        });

        revalidatePath('/admin/operations');
        revalidatePath('/admin');
        revalidatePath('/finance/transactions');
        revalidatePath('/finance/ledger');
        revalidatePath('/finance/dues');
        revalidatePath('/dashboard');

        return {
            success: true,
            message: 'Transaksi kas dihapus dan saldo berjalan seluruh buku besar telah direkalkulasi.',
        };
    } catch (err) {
        console.error('deleteCashTransactionAdminAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus transaksi kas.',
        };
    }
}

