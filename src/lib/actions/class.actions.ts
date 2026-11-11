'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { classes, classSessions } from '@/lib/db/schema';
import { requireRoles, type RoleCode } from '@/lib/rbac';
import {
    createClassSchema,
    createSessionSchema,
    setSessionOpenSchema,
    toggleClassActiveSchema,
    updateClassSchema,
    type SetSessionOpenInput,
    type UpdateClassInput,
} from '@/lib/validation/class.schema';
import type { ActionResponse } from '@/lib/actions/auth.actions';

// Hanya role ini yang boleh mengelola kelas dan sesi pertemuan.
const CLASS_MANAGEMENT_ROLES: RoleCode[] = ['ADMIN', 'CLASS_MANAGER'];

function toErrorResponse(error: unknown): ActionResponse {
    // Jangan menelan redirect()/notFound() milik Next.js.
    unstable_rethrow(error);
    return {
        success: false,
        message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
    };
}

/** Ambil string opsional dari FormData; string kosong dianggap tidak diisi. */
function optionalField(formData: FormData, key: string): string | undefined {
    const value = formData.get(key);
    return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

export async function createClassAction(
    _prev: ActionResponse | null,
    formData: FormData
): Promise<ActionResponse> {
    try {
        const user = await requireRoles(CLASS_MANAGEMENT_ROLES);

        const parsed = createClassSchema.safeParse({
            name: formData.get('name'),
            description: optionalField(formData, 'description'),
            divisionId: formData.get('divisionId'),
            dayOfWeek: formData.get('dayOfWeek'),
            startTime: formData.get('startTime'),
            endTime: formData.get('endTime'),
        });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db.insert(classes).values({ ...parsed.data, createdBy: user.id });

        revalidatePath('/classes');
        return { success: true, message: 'Kelas berhasil dibuat.' };
    } catch (error) {
        return toErrorResponse(error);
    }
}

export async function updateClassAction(
    classId: string,
    data: UpdateClassInput
): Promise<ActionResponse> {
    try {
        await requireRoles(CLASS_MANAGEMENT_ROLES);

        if (!z.uuid().safeParse(classId).success) {
            return { success: false, message: 'ID kelas tidak valid.' };
        }

        const parsed = updateClassSchema.safeParse(data);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [updated] = await db
            .update(classes)
            .set({
                name: parsed.data.name,
                description: parsed.data.description ?? null,
                divisionId: parsed.data.divisionId,
                dayOfWeek: parsed.data.dayOfWeek,
                startTime: parsed.data.startTime,
                endTime: parsed.data.endTime,
            })
            .where(eq(classes.id, classId))
            .returning({ id: classes.id });

        if (!updated) {
            return { success: false, message: 'Kelas tidak ditemukan.' };
        }

        revalidatePath('/classes');
        revalidatePath(`/classes/${classId}`);
        return { success: true, message: 'Jadwal kelas berhasil diperbarui.' };
    } catch (error) {
        return toErrorResponse(error);
    }
}

export async function toggleClassActiveAction(
    classId: string,
    isActive: boolean
): Promise<ActionResponse> {
    try {
        await requireRoles(CLASS_MANAGEMENT_ROLES);

        const parsed = toggleClassActiveSchema.safeParse({ classId, isActive });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [updated] = await db
            .update(classes)
            .set({ isActive: parsed.data.isActive })
            .where(eq(classes.id, parsed.data.classId))
            .returning({ id: classes.id, name: classes.name, isActive: classes.isActive });

        if (!updated) {
            return { success: false, message: 'Kelas tidak ditemukan.' };
        }

        revalidatePath('/classes');
        revalidatePath(`/classes/${updated.id}`);
        return {
            success: true,
            message: updated.isActive
                ? `Kelas "${updated.name}" diaktifkan kembali.`
                : `Kelas "${updated.name}" diarsipkan (nonaktif).`,
        };
    } catch (error) {
        return toErrorResponse(error);
    }
}

export async function createSessionAction(
    _prev: ActionResponse | null,
    formData: FormData
): Promise<ActionResponse> {
    try {
        await requireRoles(CLASS_MANAGEMENT_ROLES);

        const parsed = createSessionSchema.safeParse({
            classId: formData.get('classId'),
            topic: formData.get('topic'),
            sessionDate: formData.get('sessionDate'),
        });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const parentClass = await db.query.classes.findFirst({
            where: eq(classes.id, parsed.data.classId),
            columns: { id: true, isActive: true },
        });
        if (!parentClass || !parentClass.isActive) {
            return { success: false, message: 'Kelas tidak ditemukan atau tidak aktif.' };
        }

        // Sesi baru langsung terbuka untuk absensi (default kolom is_open = true).
        await db.insert(classSessions).values(parsed.data);

        revalidatePath(`/classes/${parsed.data.classId}`);
        revalidatePath('/attendance/scan');
        return { success: true, message: 'Sesi pertemuan berhasil dibuka.' };
    } catch (error) {
        return toErrorResponse(error);
    }
}

export async function setSessionOpenAction(input: SetSessionOpenInput): Promise<ActionResponse> {
    try {
        await requireRoles(CLASS_MANAGEMENT_ROLES);

        const parsed = setSessionOpenSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [updated] = await db
            .update(classSessions)
            .set({ isOpen: parsed.data.isOpen })
            .where(eq(classSessions.id, parsed.data.sessionId))
            .returning({ classId: classSessions.classId });

        if (!updated) {
            return { success: false, message: 'Sesi tidak ditemukan.' };
        }

        revalidatePath(`/classes/${updated.classId}`);
        revalidatePath('/attendance/scan');
        return {
            success: true,
            message: parsed.data.isOpen ? 'Sesi absensi dibuka.' : 'Sesi absensi ditutup.',
        };
    } catch (error) {
        return toErrorResponse(error);
    }
}
