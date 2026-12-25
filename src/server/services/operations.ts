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
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import type {
    CreateBatchInput,
    CreateDivisionInput,
    UpdateBatchInput,
    UpdateDivisionInput,
} from '@/lib/validation/admin.schema';
import type { ActionResponse, Actor } from './types';


// =========================================================
// 1. CRUD DIVISI
// =========================================================

export async function createDivision(
    actor: Actor,
    input: CreateDivisionInput
): Promise<ActionResponse> {
    const { code, prefixCode, name, description } = input;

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
    return { success: true, message: `Divisi "${name}" berhasil ditambahkan.` };
}

export async function updateDivision(
    actor: Actor,
    input: UpdateDivisionInput
): Promise<ActionResponse> {
    const { divisionId, prefixCode, name, description } = input;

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
    return { success: true, message: 'Data divisi berhasil diperbarui.' };
}

export async function deleteDivision(
    actor: Actor,
    divisionId: string
): Promise<ActionResponse> {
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
    return { success: true, message: 'Divisi berhasil dihapus.' };
}

// =========================================================
// 1B. CRUD MASTER BATCH
// =========================================================

export async function createBatch(
    actor: Actor,
    input: CreateBatchInput
): Promise<ActionResponse> {
    const { code, name, batchType, startDate, endDate, semesterIds, description, isActive } = input;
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
    return { success: true, message: `Batch ${code} (${name}) berhasil ditambahkan.` };
}

export async function updateBatch(
    actor: Actor,
    input: UpdateBatchInput
): Promise<ActionResponse> {
    const { batchId, code, name, batchType, startDate, endDate, semesterIds, description, isActive } = input;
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
    return {
        success: true,
        message:
            archivedClassesCount > 0
                ? `Batch ${code} dinonaktifkan & ${archivedClassesCount} kelas terkait otomatis diarsipkan.`
                : `Batch ${code} berhasil diperbarui.`,
    };
}

export async function deleteBatch(
    actor: Actor,
    batchId: string
): Promise<ActionResponse> {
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
    return { success: true, message: `Batch ${existing.code} berhasil dihapus.` };
}

// =========================================================
// 2. KONTROL PENUH KELAS & SESI (ADMIN)
// =========================================================

export async function deleteClassAdmin(
    actor: Actor,
    classId: string
): Promise<ActionResponse> {
    await db.delete(classes).where(eq(classes.id, classId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'CLASSES',
        action: 'DELETE',
        entityType: 'class',
        entityId: classId,
        summary: `Admin menghapus kelas (${classId})`,
    });

    return { success: true, message: 'Kelas dan seluruh sesi terkait berhasil dihapus.' };
}

export async function deleteSessionAdmin(
    actor: Actor,
    sessionId: string
): Promise<ActionResponse> {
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
    return { success: true, message: 'Sesi pertemuan dan catatan absensinya berhasil dihapus.' };
}

// =========================================================
// 3. KOREKSI PRESENSI (ADMIN)
// =========================================================

export async function deleteAttendanceAdmin(
    actor: Actor,
    attendanceId: string
): Promise<ActionResponse> {
    await db.delete(attendances).where(eq(attendances.id, attendanceId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'ATTENDANCE',
        action: 'DELETE',
        entityType: 'attendance',
        entityId: attendanceId,
        summary: `Admin menghapus catatan presensi (${attendanceId})`,
    });

    return { success: true, message: 'Catatan presensi berhasil dihapus.' };
}

// =========================================================
// 4. KOREKSI TRANSAKSI KAS & REKALKULASI SALDO (ADMIN)
// =========================================================

export async function deleteCashTransactionAdmin(
    actor: Actor,
    transactionId: string
): Promise<ActionResponse> {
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


    return {
        success: true,
        message: 'Transaksi kas dihapus dan saldo berjalan seluruh buku besar telah direkalkulasi.',
    };
}
