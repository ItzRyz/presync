import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { classes, classSessions } from '@/lib/db/schema';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import type {
    CreateClassInput,
    CreateSessionInput,
    UpdateClassInput,
} from '@/lib/validation/class.schema';
import type { ActionResponse, Actor } from './types';


export async function createClass(
    user: Actor,
    input: CreateClassInput
): Promise<ActionResponse> {
    const activeSemester = await getActiveSemester();

    const [created] = await db
        .insert(classes)
        .values({
            ...input,
            semesterId: activeSemester?.id ?? null,
            batchId: input.batchId ?? null,
            createdBy: user.id,
        })
        .returning({ id: classes.id });

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'CLASSES',
        action: 'CREATE',
        entityType: 'class',
        entityId: created?.id,
        summary: `Membuat kelas baru "${input.name}"`,
        afterData: input,
    });

    return { success: true, message: 'Kelas berhasil dibuat.' };
}

export async function updateClass(
    user: Actor,
    classId: string,
    data: UpdateClassInput
): Promise<ActionResponse> {

    const [updated] = await db
        .update(classes)
        .set({
            name: data.name,
            description: data.description ?? null,
            divisionId: data.divisionId,
            dayOfWeek: data.dayOfWeek,
            startTime: data.startTime,
            endTime: data.endTime,
        })
        .where(eq(classes.id, classId))
        .returning({ id: classes.id });

    if (!updated) {
        return { success: false, message: 'Kelas tidak ditemukan.' };
    }

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'CLASSES',
        action: 'UPDATE',
        entityType: 'class',
        entityId: classId,
        summary: `Memperbarui jadwal kelas "${data.name}"`,
        afterData: data,
    });

    return { success: true, message: 'Jadwal kelas berhasil diperbarui.' };
}

export async function toggleClassActive(
    user: Actor,
    classId: string,
    isActive: boolean
): Promise<ActionResponse> {
    const [updated] = await db
        .update(classes)
        .set({ isActive })
        .where(eq(classes.id, classId))
        .returning({ id: classes.id, name: classes.name, isActive: classes.isActive });

    if (!updated) {
        return { success: false, message: 'Kelas tidak ditemukan.' };
    }

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'CLASSES',
        action: 'UPDATE',
        entityType: 'class',
        entityId: updated.id,
        summary: updated.isActive
            ? `Mengaktifkan kembali kelas "${updated.name}"`
            : `Mengarsipkan kelas "${updated.name}"`,
        beforeData: { isActive: !updated.isActive },
        afterData: { isActive: updated.isActive },
    });

    return {
        success: true,
        message: updated.isActive
            ? `Kelas "${updated.name}" diaktifkan kembali.`
            : `Kelas "${updated.name}" diarsipkan (nonaktif).`,
    };
}

export async function createSession(
    user: Actor,
    input: CreateSessionInput
): Promise<ActionResponse> {
    const parentClass = await db.query.classes.findFirst({
        where: eq(classes.id, input.classId),
        columns: { id: true, isActive: true, name: true },
    });
    if (!parentClass || !parentClass.isActive) {
        return { success: false, message: 'Kelas tidak ditemukan atau tidak aktif.' };
    }

    // Sesi baru langsung terbuka untuk absensi (default kolom is_open = true).
    const [createdSession] = await db.insert(classSessions).values(input).returning({ id: classSessions.id });

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'CLASSES',
        action: 'CREATE',
        entityType: 'class_session',
        entityId: createdSession?.id,
        summary: `Membuka sesi pertemuan "${input.topic}" untuk kelas ${parentClass.name}`,
        afterData: input,
    });

    return { success: true, message: 'Sesi pertemuan berhasil dibuka.' };
}

export async function setSessionOpen(
    user: Actor,
    sessionId: string,
    isOpen: boolean
): Promise<ActionResponse> {
    const [updated] = await db
        .update(classSessions)
        .set({ isOpen })
        .where(eq(classSessions.id, sessionId))
        .returning({ classId: classSessions.classId });

    if (!updated) {
        return { success: false, message: 'Sesi tidak ditemukan.' };
    }

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'CLASSES',
        action: 'UPDATE',
        entityType: 'class_session',
        entityId: sessionId,
        summary: isOpen ? 'Membuka sesi absensi' : 'Menutup sesi absensi',
        afterData: { isOpen },
    });

    await invalidateCache(CACHE_KEYS.session(sessionId));
    return {
        success: true,
        message: isOpen ? 'Sesi absensi dibuka.' : 'Sesi absensi ditutup.',
    };
}
