import { and, eq, ne } from 'drizzle-orm';
import { db } from '@/lib/db';
import { classes, semesters } from '@/lib/db/schema';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import type { CreateSemesterInput, UpdateSemesterInput } from '@/lib/validation/admin.schema';
import type { ActionResponse, Actor } from './types';

async function refreshSemesterCache() {
    await invalidateCache(CACHE_KEYS.ACTIVE_SEMESTER, CACHE_KEYS.BATCHES);
}

export async function createSemester(
    actor: Actor,
    input: CreateSemesterInput
): Promise<ActionResponse> {
    const { code, name, startDate, endDate } = input;
    if (endDate < startDate) {
        return { success: false, message: 'Tanggal selesai harus setelah tanggal mulai.' };
    }

    const [dup] = await db
        .select({ id: semesters.id })
        .from(semesters)
        .where(eq(semesters.code, code))
        .limit(1);

    if (dup) {
        return { success: false, message: `Kode semester ${code} sudah digunakan.` };
    }

    const [created] = await db
        .insert(semesters)
        .values({
            code,
            name,
            startDate,
            endDate,
            isActive: false,
            isArchived: false,
        })
        .returning({ id: semesters.id });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'BATCHES',
        action: 'CREATE',
        entityType: 'semester',
        entityId: created?.id ?? code,
        summary: `Membuat periode semester baru "${name}" (${code})`,
        afterData: { code, name, startDate, endDate },
    });

    await refreshSemesterCache();
    return { success: true, message: `Semester "${name}" berhasil ditambahkan.` };
}

export async function updateSemester(
    actor: Actor,
    input: UpdateSemesterInput
): Promise<ActionResponse> {
    const { semesterId, code, name, startDate, endDate } = input;
    if (endDate < startDate) {
        return { success: false, message: 'Tanggal selesai harus setelah tanggal mulai.' };
    }

    const [existing] = await db
        .select()
        .from(semesters)
        .where(eq(semesters.id, semesterId))
        .limit(1);

    if (!existing) {
        return { success: false, message: 'Semester tidak ditemukan.' };
    }

    if (code !== existing.code) {
        const [dup] = await db
            .select({ id: semesters.id })
            .from(semesters)
            .where(eq(semesters.code, code))
            .limit(1);
        if (dup) {
            return { success: false, message: `Kode semester ${code} sudah digunakan.` };
        }
    }

    await db
        .update(semesters)
        .set({ code, name, startDate, endDate })
        .where(eq(semesters.id, semesterId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'BATCHES',
        action: 'UPDATE',
        entityType: 'semester',
        entityId: semesterId,
        summary: `Memperbarui semester "${name}" (${code})`,
        beforeData: {
            code: existing.code,
            name: existing.name,
            startDate: existing.startDate,
            endDate: existing.endDate,
        },
        afterData: { code, name, startDate, endDate },
    });

    await refreshSemesterCache();
    return { success: true, message: `Semester "${name}" berhasil diperbarui.` };
}

/**
 * Mengaktifkan semester baru sekaligus mengarsipkan kelas dari semester sebelumnya (Opsi 2A).
 */
export async function activateSemester(
    actor: Actor,
    semesterId: string
): Promise<ActionResponse> {
    const [target] = await db
        .select()
        .from(semesters)
        .where(eq(semesters.id, semesterId))
        .limit(1);

    if (!target) {
        return { success: false, message: 'Semester tidak ditemukan.' };
    }

    let archivedClassesCount = 0;

    await db.transaction(async (tx) => {
        await tx
            .update(semesters)
            .set({ isActive: false })
            .where(ne(semesters.id, semesterId));

        await tx
            .update(semesters)
            .set({ isActive: true, isArchived: false })
            .where(eq(semesters.id, semesterId));

        // Opsi 2A: Auto-archive kelas aktif dari semester lain
        const archived = await tx
            .update(classes)
            .set({ isActive: false })
            .where(and(eq(classes.isActive, true), ne(classes.semesterId, semesterId)))
            .returning({ id: classes.id });

        archivedClassesCount = archived.length;
    });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'BATCHES',
        action: 'UPDATE',
        entityType: 'semester',
        entityId: semesterId,
        summary: `Mengaktifkan semester "${target.name}" (auto-arsip ${archivedClassesCount} kelas lama)`,
        afterData: {
            isActive: true,
            archivedClassesCount,
        },
    });

    await refreshSemesterCache();
    return {
        success: true,
        message: `Semester "${target.name}" aktif. ${archivedClassesCount} kelas periode sebelumnya otomatis diarsipkan.`,
    };
}

export async function archiveSemester(
    actor: Actor,
    semesterId: string
): Promise<ActionResponse> {
    const [target] = await db
        .select()
        .from(semesters)
        .where(eq(semesters.id, semesterId))
        .limit(1);

    if (!target) {
        return { success: false, message: 'Semester tidak ditemukan.' };
    }
    if (target.isActive) {
        return {
            success: false,
            message: 'Semester yang sedang aktif tidak dapat diarsipkan. Aktifkan semester lain terlebih dahulu.',
        };
    }

    await db
        .update(semesters)
        .set({ isArchived: !target.isArchived })
        .where(eq(semesters.id, semesterId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'BATCHES',
        action: 'UPDATE',
        entityType: 'semester',
        entityId: semesterId,
        summary: target.isArchived
            ? `Membuka kembali arsip semester "${target.name}"`
            : `Mengarsipkan semester "${target.name}"`,
        beforeData: { isArchived: target.isArchived },
        afterData: { isArchived: !target.isArchived },
    });

    await refreshSemesterCache();
    return {
        success: true,
        message: target.isArchived
            ? `Semester "${target.name}" dipulihkan dari arsip.`
            : `Semester "${target.name}" diarsipkan.`,
    };
}

/**
 * Salin/lanjutkan kelas dari semester lama ke semester yang sedang aktif (Opsi 2A).
 */
export async function cloneClassToActiveSemester(
    actor: Actor,
    sourceClassId: string
): Promise<ActionResponse> {
    const activeSemester = await getActiveSemester();
    if (!activeSemester) {
        return { success: false, message: 'Belum ada semester aktif.' };
    }

    const source = await db.query.classes.findFirst({
        where: eq(classes.id, sourceClassId),
    });
    if (!source) {
        return { success: false, message: 'Kelas sumber tidak ditemukan.' };
    }

    const [cloned] = await db
        .insert(classes)
        .values({
            divisionId: source.divisionId,
            semesterId: activeSemester.id,
            batchId: source.batchId,
            name: source.name,
            description: source.description,
            dayOfWeek: source.dayOfWeek,
            startTime: source.startTime,
            endTime: source.endTime,
            isActive: true,
            createdBy: actor.id,
        })
        .returning({ id: classes.id });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'CLASSES',
        action: 'CREATE',
        entityType: 'class',
        entityId: cloned?.id,
        summary: `Menyalin kelas "${source.name}" ke semester aktif "${activeSemester.name}"`,
        afterData: {
            sourceClassId,
            targetSemesterId: activeSemester.id,
        },
    });

    return {
        success: true,
        message: `Kelas "${source.name}" berhasil disalin ke ${activeSemester.name}.`,
    };
}
