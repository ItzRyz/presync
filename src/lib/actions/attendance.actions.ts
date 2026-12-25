'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { buildClassRecap, isClassMember, isLate, type RecapSheet } from '@/lib/attendance';
import { db } from '@/lib/db';
import { loadAttendanceData } from '@/lib/db/queries/attendance';
import { attendances, classes, classSessions, users } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import { recordAuditLog } from '@/lib/audit';
import {
    acquireScanDedupe,
    CACHE_KEYS,
    CACHE_TTL,
    getOrSetCache,
} from '@/lib/cache/redis';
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

        const isFreshScan = await acquireScanDedupe(sessionId, code);
        if (!isFreshScan) {
            return {
                success: false,
                message: 'Scan duplikat terdeteksi, mohon tunggu beberapa detik.',
            };
        }

        const session = await getOrSetCache(
            CACHE_KEYS.session(sessionId),
            CACHE_TTL.SESSION_STATUS,
            () =>
                db.query.classSessions.findFirst({
                    where: eq(classSessions.id, sessionId),
                    columns: { id: true, classId: true, isOpen: true, sessionDate: true },
                    with: {
                        class: {
                            columns: { divisionId: true, batchId: true, startTime: true },
                            with: { batch: { columns: { code: true } } },
                        },
                    },
                })
        );
        if (!session) {
            return { success: false, message: 'Sesi tidak ditemukan.' };
        }
        if (!session.isOpen) {
            return { success: false, message: 'Sesi absensi sudah ditutup.' };
        }

        const member = await getOrSetCache(
            CACHE_KEYS.barcode(code),
            CACHE_TTL.MEMBER_BARCODE,
            () =>
                db.query.users.findFirst({
                    where: eq(users.barcodeId, code),
                    columns: {
                        id: true,
                        fullName: true,
                        barcodeId: true,
                        isActive: true,
                        divisionId: true,
                        batchId: true,
                        batch: true,
                    },
                })
        );
        if (!member) {
            return { success: false, message: `Kartu ${code} tidak terdaftar.` };
        }
        if (!member.isActive) {
            return { success: false, message: `Akun ${member.fullName} tidak aktif.` };
        }

        const scannedAt = new Date();
        const status = isLate(scannedAt, session.sessionDate, session.class.startTime)
            ? 'LATE'
            : 'PRESENT';
        const guestNote = isClassMember(member, session.class) ? '' : ' (tamu, di luar kelas ini)';

        // Unique index (session_id, user_id) menjadi penjaga akhir double-scan,
        // termasuk saat dua scan untuk anggota yang sama masuk bersamaan.
        const inserted = await db
            .insert(attendances)
            .values({
                sessionId,
                userId: member.id,
                scanMethod: SCAN_METHOD[format],
                status,
                scannedBy: operator.id,
                scannedAt,
            })
            .onConflictDoNothing({ target: [attendances.sessionId, attendances.userId] })
            .returning({ id: attendances.id });

        if (inserted.length === 0) {
            return { success: false, message: `${member.fullName} sudah tercatat di sesi ini.` };
        }

        await recordAuditLog({
            actor: { id: operator.id, name: operator.fullName, email: operator.email },
            module: 'ATTENDANCE',
            action: 'CHECK_IN',
            entityType: 'attendance',
            entityId: inserted[0].id,
            summary: `Scan absensi ${member.fullName} (${member.barcodeId}) via ${SCAN_METHOD[format]}`,
            afterData: {
                sessionId,
                userId: member.id,
                memberName: member.fullName,
                status,
                scanMethod: SCAN_METHOD[format],
            },
        });

        revalidatePath('/attendance/history');
        revalidatePath(`/classes/${session.classId}`);
        return {
            success: true,
            message: `${member.fullName} tercatat ${status === 'LATE' ? 'terlambat' : 'hadir'}${guestNote}.`,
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

        await recordAuditLog({
            actor: { id: operator.id, name: operator.fullName, email: operator.email },
            module: 'ATTENDANCE',
            action: 'CREATE',
            entityType: 'attendance',
            entityId: `${sessionId}:${member.id}`,
            summary: `Absensi manual ${member.fullName} (${ATTENDANCE_STATUS_LABELS[status]})`,
            afterData: {
                sessionId,
                userId: member.id,
                memberName: member.fullName,
                status,
                scanMethod: 'MANUAL',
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
        const operator = await requireRoles(['ADMIN', 'CLASS_MANAGER']);

        const parsed = updateAttendanceStatusSchema.safeParse({ attendanceId, status });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existing = await db.query.attendances.findFirst({
            where: eq(attendances.id, parsed.data.attendanceId),
            columns: { id: true, status: true },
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

        await recordAuditLog({
            actor: { id: operator.id, name: operator.fullName, email: operator.email },
            module: 'ATTENDANCE',
            action: 'UPDATE',
            entityType: 'attendance',
            entityId: parsed.data.attendanceId,
            summary: `Mengubah status kehadiran ${existing.user.fullName} dari ${existing.status} menjadi ${parsed.data.status}`,
            beforeData: { status: existing.status },
            afterData: { status: parsed.data.status },
        });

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

export async function getClassRecapAction(
    classId: string
): Promise<{ success: true; className: string; sheets: RecapSheet[] } | { success: false; message: string }> {
    try {
        await requireRoles(['ADMIN', 'CLASS_MANAGER']);

        if (!z.uuid().safeParse(classId).success) {
            return { success: false, message: 'ID kelas tidak valid.' };
        }

        const [cls, data] = await Promise.all([
            db.query.classes.findFirst({
                where: eq(classes.id, classId),
                columns: { name: true },
            }),
            loadAttendanceData({ classId }),
        ]);
        if (!cls) return { success: false, message: 'Kelas tidak ditemukan.' };

        return { success: true, className: cls.name, sheets: buildClassRecap(data) };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}
