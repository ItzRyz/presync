'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { classes, semesters } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import {
    createSemesterSchema,
    updateSemesterSchema,
    type CreateSemesterInput,
    type UpdateSemesterInput,
} from '@/lib/validation/admin.schema';
import type { ActionResponse } from '@/lib/actions/auth.actions';

async function revalidateSemesterPaths() {
    await invalidateCache(CACHE_KEYS.ACTIVE_SEMESTER, CACHE_KEYS.BATCHES);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/semesters');
    revalidatePath('/admin/batches');
    revalidatePath('/classes');
    revalidatePath('/attendance/history');
    revalidatePath('/finance');
    revalidatePath('/finance/ledger');
    revalidatePath('/dashboard');
    revalidatePath('/profile');
}

export async function createSemesterAction(
    input: CreateSemesterInput
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        const parsed = createSemesterSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { code, name, startDate, endDate } = parsed.data;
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

        await revalidateSemesterPaths();
        return { success: true, message: `Semester "${name}" berhasil ditambahkan.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal membuat semester.',
        };
    }
}

export async function updateSemesterAction(
    input: UpdateSemesterInput
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        const parsed = updateSemesterSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { semesterId, code, name, startDate, endDate } = parsed.data;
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

        await revalidateSemesterPaths();
        return { success: true, message: `Semester "${name}" berhasil diperbarui.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal memperbarui semester.',
        };
    }
}

/**
 * Mengaktifkan semester baru sekaligus mengarsipkan kelas dari semester sebelumnya (Opsi 2A).
 */
export async function activateSemesterAction(semesterId: string): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
        if (!z.string().uuid().safeParse(semesterId).success) {
            return { success: false, message: 'ID semester tidak valid.' };
        }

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

        await revalidateSemesterPaths();
        return {
            success: true,
            message: `Semester "${target.name}" aktif. ${archivedClassesCount} kelas periode sebelumnya otomatis diarsipkan.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mengaktifkan semester.',
        };
    }
}

export async function archiveSemesterAction(semesterId: string): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);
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

        await revalidateSemesterPaths();
        return {
            success: true,
            message: target.isArchived
                ? `Semester "${target.name}" dipulihkan dari arsip.`
                : `Semester "${target.name}" diarsipkan.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mengubah arsip semester.',
        };
    }
}

/**
 * Salin/lanjutkan kelas dari semester lama ke semester yang sedang aktif (Opsi 2A).
 */
export async function cloneClassToActiveSemesterAction(
    sourceClassId: string
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN', 'CLASS_MANAGER']);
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

        revalidatePath('/classes');
        return {
            success: true,
            message: `Kelas "${source.name}" berhasil disalin ke ${activeSemester.name}.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal menyalin kelas.',
        };
    }
}

