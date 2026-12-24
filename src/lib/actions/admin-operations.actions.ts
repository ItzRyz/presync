'use server';

import { revalidatePath } from 'next/cache';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
    attendances,
    batches,
    batchSemesters,
    cashTransactions,
    classes,
    classSessions,
    divisions,
    users,
} from '@/lib/db/schema';
import { lockCashLedger } from '@/lib/db/cash-ledger';
import { requireRoles } from '@/lib/rbac';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import {
    createBatchSchema,
    createDivisionSchema,
    deleteAttendanceAdminSchema,
    deleteBatchSchema,
    deleteCashTransactionAdminSchema,
    deleteClassAdminSchema,
    deleteDivisionSchema,
    deleteSessionAdminSchema,
    updateAttendanceStatusAdminSchema,
    updateBatchSchema,
    updateDivisionSchema,
    type CreateBatchInput,
    type CreateDivisionInput,
    type UpdateAttendanceStatusAdminInput,
    type UpdateBatchInput,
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
        const actor = await requireRoles(['ADMIN']);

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

        const [created] = await db.insert(divisions).values({
            code,
            prefixCode,
            name,
            description: description || null,
        }).returning({ id: divisions.id });

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'DIVISIONS',
            action: 'CREATE',
            entityType: 'division',
            entityId: created?.id ?? code,
            summary: `Menambahkan divisi "${name}" (${code})`,
            afterData: { code, prefixCode, name, description: description || null },
        });

        await invalidateCache(CACHE_KEYS.DIVISIONS);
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
        const actor = await requireRoles(['ADMIN']);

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

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'DIVISIONS',
            action: 'UPDATE',
            entityType: 'division',
            entityId: divisionId,
            summary: `Memperbarui divisi "${name}"`,
            afterData: { prefixCode, name, description: description || null },
        });

        await invalidateCache(CACHE_KEYS.DIVISIONS);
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
        const actor = await requireRoles(['ADMIN']);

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

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'DIVISIONS',
            action: 'DELETE',
            entityType: 'division',
            entityId: divisionId,
            summary: `Menghapus divisi (${divisionId})`,
        });

        await invalidateCache(CACHE_KEYS.DIVISIONS);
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
// 1B. CRUD MASTER BATCH
// =========================================================

export async function createBatchAction(input: CreateBatchInput): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        const parsed = createBatchSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { code, name, batchType, startDate, endDate, semesterIds, description, isActive } = parsed.data;
        const [dup] = await db
            .select({ id: batches.id })
            .from(batches)
            .where(eq(batches.code, code))
            .limit(1);

        if (dup) {
            return { success: false, message: `Kode batch ${code} sudah terdaftar.` };
        }

        const [created] = await db.insert(batches).values({
            code,
            name: name.trim(),
            batchType,
            startDate: startDate || null,
            endDate: endDate || null,
            description: description?.trim() || null,
            isActive,
        }).returning({ id: batches.id });

        if (created && semesterIds && semesterIds.length > 0) {
            await db
                .insert(batchSemesters)
                .values(semesterIds.map((semesterId) => ({ batchId: created.id, semesterId })))
                .onConflictDoNothing();
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'BATCHES',
            action: 'CREATE',
            entityType: 'batch',
            entityId: created?.id ?? code,
            summary: `Menambahkan batch ${code} (${name.trim()}) [${batchType}]`,
            afterData: { code, name: name.trim(), batchType, startDate, endDate, semesterIds, description: description?.trim() || null, isActive },
        });

        await invalidateCache(CACHE_KEYS.BATCHES);
        revalidatePath('/admin/batches');
        revalidatePath('/admin/users');
        return { success: true, message: `Batch ${code} (${name}) berhasil ditambahkan.` };
    } catch (err) {
        console.error('createBatchAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menambahkan batch.',
        };
    }
}

export async function updateBatchAction(input: UpdateBatchInput): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        const parsed = updateBatchSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { batchId, code, name, batchType, startDate, endDate, semesterIds, description, isActive } = parsed.data;
        const [existing] = await db
            .select({ id: batches.id, code: batches.code, isActive: batches.isActive })
            .from(batches)
            .where(eq(batches.id, batchId))
            .limit(1);

        if (!existing) {
            return { success: false, message: 'Batch tidak ditemukan.' };
        }

        if (code !== existing.code) {
            const [dup] = await db
                .select({ id: batches.id })
                .from(batches)
                .where(eq(batches.code, code))
                .limit(1);
            if (dup) {
                return { success: false, message: `Kode batch ${code} sudah digunakan.` };
            }
        }

        let archivedClassesCount = 0;

        await db.transaction(async (tx) => {
            await tx
                .update(batches)
                .set({
                    code,
                    name: name.trim(),
                    batchType,
                    startDate: startDate || null,
                    endDate: endDate || null,
                    description: description?.trim() || null,
                    isActive,
                })
                .where(eq(batches.id, batchId));

            if (semesterIds !== undefined) {
                await tx.delete(batchSemesters).where(eq(batchSemesters.batchId, batchId));
                if (semesterIds.length > 0) {
                    await tx
                        .insert(batchSemesters)
                        .values(semesterIds.map((semesterId) => ({ batchId, semesterId })))
                        .onConflictDoNothing();
                }
            }

            if (code !== existing.code) {
                await tx
                    .update(users)
                    .set({ batch: code, batchId })
                    .where(eq(users.batch, existing.code));
            }

            // Opsi 2A: Auto-archive kelas terkait saat batch dinonaktifkan / pergantian batch
            if (existing.isActive && !isActive) {
                const archived = await tx
                    .update(classes)
                    .set({ isActive: false })
                    .where(and(eq(classes.batchId, batchId), eq(classes.isActive, true)))
                    .returning({ id: classes.id });
                archivedClassesCount = archived.length;
            }
        });

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'BATCHES',
            action: 'UPDATE',
            entityType: 'batch',
            entityId: batchId,
            summary:
                archivedClassesCount > 0
                    ? `Memperbarui batch ${code} (${name.trim()}) & auto-arsip ${archivedClassesCount} kelas`
                    : `Memperbarui batch ${code} (${name.trim()})`,
            beforeData: { code: existing.code, isActive: existing.isActive },
            afterData: { code, name: name.trim(), batchType, startDate, endDate, semesterIds, description: description?.trim() || null, isActive, archivedClassesCount },
        });

        await invalidateCache(CACHE_KEYS.BATCHES);
        revalidatePath('/admin/batches');
        revalidatePath('/admin/users');
        revalidatePath('/classes');
        return {
            success: true,
            message:
                archivedClassesCount > 0
                    ? `Batch ${code} dinonaktifkan & ${archivedClassesCount} kelas terkait otomatis diarsipkan.`
                    : `Batch ${code} berhasil diperbarui.`,
        };
    } catch (err) {
        console.error('updateBatchAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal memperbarui batch.',
        };
    }
}

export async function deleteBatchAction(batchId: string): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        const parsed = deleteBatchSchema.safeParse({ batchId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [existing] = await db
            .select({ id: batches.id, code: batches.code })
            .from(batches)
            .where(eq(batches.id, batchId))
            .limit(1);

        if (!existing) {
            return { success: false, message: 'Batch tidak ditemukan.' };
        }

        const linkedUsers = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.batch, existing.code))
            .limit(1);

        if (linkedUsers.length > 0) {
            return {
                success: false,
                message: 'Batch tidak dapat dihapus karena masih ada anggota yang terdaftar di batch ini.',
            };
        }

        await db.delete(batches).where(eq(batches.id, batchId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'BATCHES',
            action: 'DELETE',
            entityType: 'batch',
            entityId: batchId,
            summary: `Menghapus batch ${existing.code}`,
            beforeData: { code: existing.code },
        });

        await invalidateCache(CACHE_KEYS.BATCHES);
        revalidatePath('/admin/batches');
        revalidatePath('/admin/users');
        return { success: true, message: `Batch ${existing.code} berhasil dihapus.` };
    } catch (err) {
        console.error('deleteBatchAction error:', err);
        return {
            success: false,
            message: err instanceof Error ? err.message : 'Gagal menghapus batch.',
        };
    }
}

// =========================================================
// 2. KONTROL PENUH KELAS & SESI (ADMIN)
// =========================================================

export async function deleteClassAdminAction(classId: string): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = deleteClassAdminSchema.safeParse({ classId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(classes).where(eq(classes.id, classId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'CLASSES',
            action: 'DELETE',
            entityType: 'class',
            entityId: classId,
            summary: `Admin menghapus kelas (${classId})`,
        });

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
        const actor = await requireRoles(['ADMIN']);

        const parsed = deleteSessionAdminSchema.safeParse({ sessionId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(classSessions).where(eq(classSessions.id, sessionId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'CLASSES',
            action: 'DELETE',
            entityType: 'class_session',
            entityId: sessionId,
            summary: `Admin menghapus sesi pertemuan (${sessionId})`,
        });

        await invalidateCache(CACHE_KEYS.session(sessionId));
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
        const actor = await requireRoles(['ADMIN']);

        const parsed = updateAttendanceStatusAdminSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db
            .update(attendances)
            .set({ status: parsed.data.status })
            .where(eq(attendances.id, parsed.data.attendanceId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'ATTENDANCE',
            action: 'UPDATE',
            entityType: 'attendance',
            entityId: parsed.data.attendanceId,
            summary: `Admin mengoreksi status presensi menjadi ${parsed.data.status}`,
            afterData: { status: parsed.data.status },
        });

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
        const actor = await requireRoles(['ADMIN']);

        const parsed = deleteAttendanceAdminSchema.safeParse({ attendanceId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.delete(attendances).where(eq(attendances.id, attendanceId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'ATTENDANCE',
            action: 'DELETE',
            entityType: 'attendance',
            entityId: attendanceId,
            summary: `Admin menghapus catatan presensi (${attendanceId})`,
        });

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
        const actor = await requireRoles(['ADMIN']);

        const parsed = deleteCashTransactionAdminSchema.safeParse({ transactionId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.transaction(async (tx) => {
            await lockCashLedger(tx);
            await tx.delete(cashTransactions).where(eq(cashTransactions.id, transactionId));

            // Rekalkulasi balance_before dan balance_after secara berurutan kronologis
            const remaining = await tx
                .select({
                    id: cashTransactions.id,
                    type: cashTransactions.type,
                    amount: cashTransactions.amount,
                })
                .from(cashTransactions)
                .orderBy(asc(cashTransactions.seq));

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

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'FINANCE',
            action: 'DELETE',
            entityType: 'cash_transaction',
            entityId: transactionId,
            summary: `Admin menghapus transaksi kas (${transactionId}) & merekalkulasi buku besar`,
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

