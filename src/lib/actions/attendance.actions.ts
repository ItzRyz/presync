'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { attendances, classSessions, users } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import {
    ATTENDANCE_STATUS_LABELS,
    recordManualAttendanceSchema,
    scanAttendanceSchema,
    updateAttendanceStatusSchema,
    type AttendanceStatus,
    type RecordManualAttendanceInput,
    type ScanAttendanceInput,
} from '@/lib/validation/attendance.schema';
import type { ActionResponse } from './auth.actions';

export type ScanAttendanceResponse =
    | { success: true; message: string; member: { fullName: string; barcodeId: string } }
    | { success: false; message: string };

// Format html5-qrcode -> enum scan_method di database.
const SCAN_METHOD = {
    QR_CODE: 'QR_CODE',
    CODE_128: 'BARCODE_128',
} as const;

export async function scanAttendanceAction(input: ScanAttendanceInput): Promise<ScanAttendanceResponse> {
    try {
        // Scan dilakukan oleh operator (pengelola kelas), bukan oleh anggota sendiri.
        const operator = await requireRoles(['ADMIN', 'CLASS_MANAGER']);

        const parsed = scanAttendanceSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }
        const { sessionId, code, format } = parsed.data;

        const session = await db.query.classSessions.findFirst({
            where: eq(classSessions.id, sessionId),
            columns: { id: true, classId: true, isOpen: true },
        });
        if (!session) {
            return { success: false, message: 'Sesi tidak ditemukan.' };
        }
        if (!session.isOpen) {
            return { success: false, message: 'Sesi absensi sudah ditutup.' };
        }

        const member = await db.query.users.findFirst({
            where: eq(users.barcodeId, code),
            columns: { id: true, fullName: true, barcodeId: true, isActive: true },
        });
        if (!member) {
            return { success: false, message: `Kartu ${code} tidak terdaftar.` };
        }
        if (!member.isActive) {
            return { success: false, message: `Akun ${member.fullName} tidak aktif.` };
        }

        // Unique index (session_id, user_id) menjadi penjaga akhir double-scan,
        // termasuk saat dua scan untuk anggota yang sama masuk bersamaan.
        const inserted = await db
            .insert(attendances)
            .values({
                sessionId,
                userId: member.id,
                scanMethod: SCAN_METHOD[format],
                scannedBy: operator.id,
            })
            .onConflictDoNothing({ target: [attendances.sessionId, attendances.userId] })
            .returning({ id: attendances.id });

        if (inserted.length === 0) {
            return { success: false, message: `${member.fullName} sudah tercatat hadir di sesi ini.` };
        }

        revalidatePath('/attendance/history');
        revalidatePath(`/classes/${session.classId}`);
        return {
            success: true,
            message: `${member.fullName} tercatat hadir.`,
            member: { fullName: member.fullName, barcodeId: member.barcodeId },
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function recordManualAttendanceAction(
    input: RecordManualAttendanceInput
): Promise<ActionResponse> {
    try {
        const operator = await requireRoles(['ADMIN', 'CLASS_MANAGER']);

        const parsed = recordManualAttendanceSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { sessionId, userId, status } = parsed.data;

        const session = await db.query.classSessions.findFirst({
            where: eq(classSessions.id, sessionId),
            columns: { id: true, classId: true },
        });
        if (!session) {
            return { success: false, message: 'Sesi pertemuan tidak ditemukan.' };
        }

        const member = await db.query.users.findFirst({
            where: eq(users.id, userId),
            columns: { id: true, fullName: true, isActive: true },
        });
        if (!member || !member.isActive) {
            return { success: false, message: 'Anggota tidak ditemukan atau tidak aktif.' };
        }

        await db
            .insert(attendances)
            .values({
                sessionId,
                userId: member.id,
                scanMethod: 'MANUAL',
                status,
                scannedBy: operator.id,
                scannedAt: new Date(),
            })
            .onConflictDoUpdate({
                target: [attendances.sessionId, attendances.userId],
                set: {
                    scanMethod: 'MANUAL',
                    status,
                    scannedBy: operator.id,
                    scannedAt: new Date(),
                },
            });

        revalidatePath(`/classes/${session.classId}`);
        revalidatePath('/attendance/history');
        return {
            success: true,
            message: `Absensi manual ${member.fullName} (${ATTENDANCE_STATUS_LABELS[status]}) berhasil disimpan.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function updateAttendanceStatusAction(
    attendanceId: string,
    status: AttendanceStatus
): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN', 'CLASS_MANAGER']);

        const parsed = updateAttendanceStatusSchema.safeParse({ attendanceId, status });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existing = await db.query.attendances.findFirst({
            where: eq(attendances.id, parsed.data.attendanceId),
            columns: { id: true },
            with: {
                session: { columns: { classId: true } },
                user: { columns: { fullName: true } },
            },
        });

        if (!existing) {
            return { success: false, message: 'Data kehadiran tidak ditemukan.' };
        }

        await db
            .update(attendances)
            .set({ status: parsed.data.status })
            .where(eq(attendances.id, parsed.data.attendanceId));

        revalidatePath(`/classes/${existing.session.classId}`);
        revalidatePath('/attendance/history');
        return {
            success: true,
            message: `Status kehadiran ${existing.user.fullName} diubah menjadi ${ATTENDANCE_STATUS_LABELS[parsed.data.status]}.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}
