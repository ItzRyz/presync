import { and, eq, gt, ne } from 'drizzle-orm';
import { buildClassRecap, isClassMember, isLate, type RecapSheet } from '@/lib/attendance';
import { db } from '@/lib/db';
import { loadAttendanceData } from '@/lib/db/queries/attendance';
import { attendances, classes, classSessions, memberPhotos, users } from '@/lib/db/schema';
import { recordAuditLog } from '@/lib/audit';
import { wibDateKey } from '@/lib/wib';
import {
    CACHE_KEYS,
    CACHE_TTL,
    getOrSetCache,
} from '@/lib/cache/redis';
import {
    ATTENDANCE_STATUS_LABELS,
    type AttendanceStatus,
    type RecordManualAttendanceInput,
    type ScanAttendanceInput,
} from '@/lib/validation/attendance.schema';
import { findPhotoVersion } from './photos';
import type { ActionResponse, Actor } from './types';

export type ScanAttendanceResponse =
    | { success: true; message: string; scan: ScanResult }
    | { success: false; message: string };

export interface ScanResult {
    attendanceId: string;
    memberId: string;
    fullName: string;
    barcodeId: string;
    isLate: boolean;
    isGuest: boolean;
    photoVersion: number | null;
}

// Setelah ini, koreksi dilakukan lewat halaman kelas atau admin.
const CANCEL_WINDOW_MINUTES = 10;

// Format html5-qrcode -> enum scan_method di database.
const SCAN_METHOD = {
    QR_CODE: 'QR_CODE',
    CODE_128: 'BARCODE_128',
} as const;

export async function scanAttendance(
    operator: Actor,
    input: ScanAttendanceInput
): Promise<ScanAttendanceResponse> {
    // Scan dilakukan oleh operator (pengelola kelas), bukan oleh anggota sendiri.
    const { sessionId, code, format } = input;

    const now = Date.now();
    const scannedAt = new Date(input.scannedAt);
    if (scannedAt.getTime() > now + 2 * 60_000) {
        return { success: false, message: 'Jam perangkat tidak sesuai. Muat ulang halaman scan.' };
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
    // Scan offline boleh menyusul walau sesi sudah ditutup, asalkan dilakukan pada hari sesi itu.
    const age = now - scannedAt.getTime();
    const isLateDelivery =
        age > 60_000 && age < 24 * 60 * 60_000 && wibDateKey(scannedAt) === session.sessionDate;
    if (!session.isOpen && !isLateDelivery) {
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

    const status = isLate(scannedAt, session.sessionDate, session.class.startTime)
        ? 'LATE'
        : 'PRESENT';
    const isGuest = !isClassMember(member, session.class);
    const guestNote = isGuest ? ' (tamu, di luar kelas ini)' : '';

    // Unique index (session_id, user_id) menjadi penjaga akhir double-scan,
    // termasuk saat dua scan untuk anggota yang sama masuk bersamaan.
    const [inserted, photoVersion] = await Promise.all([
        db
            .insert(attendances)
            .values({
                id: input.id,
                sessionId,
                userId: member.id,
                scanMethod: SCAN_METHOD[format],
                status,
                scannedBy: operator.id,
                scannedAt,
            })
            .onConflictDoNothing({ target: [attendances.sessionId, attendances.userId] })
            .returning({ id: attendances.id }),
        findPhotoVersion(member.id),
    ]);

    const result: ScanAttendanceResponse = {
        success: true,
        message: `${member.fullName} tercatat ${status === 'LATE' ? 'terlambat' : 'hadir'}${guestNote}.`,
        scan: {
            attendanceId: input.id,
            memberId: member.id,
            fullName: member.fullName,
            barcodeId: member.barcodeId,
            isLate: status === 'LATE',
            isGuest,
            photoVersion,
        },
    };

    if (inserted.length === 0) {
        const existing = await db.query.attendances.findFirst({
            where: and(eq(attendances.sessionId, sessionId), eq(attendances.userId, member.id)),
            columns: { id: true },
        });
        // Balasan pertama hilang di jalan, lalu perangkat mengirim ulang scan yang sama.
        if (existing?.id === input.id) return result;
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

    return result;
}

export type RosterMember = Awaited<ReturnType<typeof getScanRoster>>['members'][number];

/** Bekal scan tanpa internet: anggota aktif dan jam server. */
export async function getScanRoster() {
    const members = await db
        .select({
            id: users.id,
            fullName: users.fullName,
            barcodeId: users.barcodeId,
            divisionId: users.divisionId,
            batchId: users.batchId,
            batch: users.batch,
            photoUpdatedAt: memberPhotos.updatedAt,
        })
        .from(users)
        .leftJoin(memberPhotos, eq(memberPhotos.userId, users.id))
        .where(eq(users.isActive, true));
    return {
        success: true as const,
        serverTime: Date.now(),
        members: members.map(({ photoUpdatedAt, ...member }) => ({
            ...member,
            photoVersion: photoUpdatedAt?.getTime() ?? null,
        })),
    };
}

/** Operator membatalkan scan-nya sendiri karena orangnya bukan pemilik kartu. */
export async function cancelOwnScan(operator: Actor, attendanceId: string): Promise<ActionResponse> {
    const [cancelled] = await db
        .delete(attendances)
        .where(
            and(
                eq(attendances.id, attendanceId),
                eq(attendances.scannedBy, operator.id),
                ne(attendances.scanMethod, 'MANUAL'),
                gt(attendances.scannedAt, new Date(Date.now() - CANCEL_WINDOW_MINUTES * 60_000))
            )
        )
        .returning({ sessionId: attendances.sessionId, userId: attendances.userId });
    if (!cancelled) {
        return {
            success: false,
            message: `Hanya scan Anda sendiri dalam ${CANCEL_WINDOW_MINUTES} menit terakhir yang bisa dibatalkan di sini.`,
        };
    }

    const member = await db.query.users.findFirst({
        where: eq(users.id, cancelled.userId),
        columns: { fullName: true },
    });
    await recordAuditLog({
        actor: { id: operator.id, name: operator.fullName, email: operator.email },
        module: 'ATTENDANCE',
        action: 'DELETE',
        entityType: 'attendance',
        entityId: attendanceId,
        summary: `Membatalkan scan ${member?.fullName}: bukan pemilik kartu`,
        beforeData: cancelled,
    });
    return { success: true, message: `Absensi ${member?.fullName} dibatalkan.` };
}

export async function recordManualAttendance(
    operator: Actor,
    input: RecordManualAttendanceInput
): Promise<ActionResponse> {
    const { sessionId, userId, status } = input;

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

    return {
        success: true,
        message: `Absensi manual ${member.fullName} (${ATTENDANCE_STATUS_LABELS[status]}) berhasil disimpan.`,
    };
}

export async function updateAttendanceStatus(
    operator: Actor,
    attendanceId: string,
    status: AttendanceStatus
): Promise<ActionResponse> {
    const existing = await db.query.attendances.findFirst({
        where: eq(attendances.id, attendanceId),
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
        .set({ status: status })
        .where(eq(attendances.id, attendanceId));

    await recordAuditLog({
        actor: { id: operator.id, name: operator.fullName, email: operator.email },
        module: 'ATTENDANCE',
        action: 'UPDATE',
        entityType: 'attendance',
        entityId: attendanceId,
        summary: `Mengubah status kehadiran ${existing.user.fullName} dari ${existing.status} menjadi ${status}`,
        beforeData: { status: existing.status },
        afterData: { status: status },
    });

    return {
        success: true,
        message: `Status kehadiran ${existing.user.fullName} diubah menjadi ${ATTENDANCE_STATUS_LABELS[status]}.`,
    };
}

export async function getClassRecap(
    classId: string
): Promise<{ success: true; className: string; sheets: RecapSheet[] } | { success: false; message: string }> {
    const [cls, data] = await Promise.all([
        db.query.classes.findFirst({
            where: eq(classes.id, classId),
            columns: { name: true },
        }),
        loadAttendanceData({ classId }),
    ]);
    if (!cls) return { success: false, message: 'Kelas tidak ditemukan.' };

    return { success: true, className: cls.name, sheets: buildClassRecap(data) };
}
