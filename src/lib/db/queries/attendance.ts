import { and, asc, desc, eq, gte } from "drizzle-orm";

import type { AttendanceData } from "@/lib/attendance";
import { db } from "../client";
import { attendances, classSessions, users } from "../schema";

const HISTORY_LIMIT = 250;

const historyRelations = {
    session: {
        columns: { topic: true, sessionDate: true },
        with: {
            class: {
                columns: { name: true, semesterId: true, batchId: true },
                with: {
                    division: { columns: { name: true } },
                    semester: { columns: { id: true, code: true, name: true } },
                    batch: { columns: { id: true, code: true, name: true } },
                },
            },
        },
    },
    user: { columns: { fullName: true, barcodeId: true, batch: true, batchId: true } },
} as const;

export async function listAttendanceHistoryForUser(userId: string, limit = HISTORY_LIMIT) {
    return db.query.attendances.findMany({
        where: eq(attendances.userId, userId),
        orderBy: desc(attendances.scannedAt),
        limit,
        with: historyRelations,
    });
}

export async function listRecentAttendanceHistory(limit = HISTORY_LIMIT) {
    return db.query.attendances.findMany({
        orderBy: desc(attendances.scannedAt),
        limit,
        with: historyRelations,
    });
}

/**
 * Data mentah untuk menghitung kehadiran dengan aturan di lib/attendance.
 * shortcut: dihitung di aplikasi, pindahkan ke SQL jika catatan absensi mencapai puluhan ribu.
 */
export async function loadAttendanceData(
    filter: { classId?: string; fromDate?: string; userId?: string } = {}
): Promise<AttendanceData> {
    const sessionFilter = and(
        filter.classId ? eq(classSessions.classId, filter.classId) : undefined,
        filter.fromDate ? gte(classSessions.sessionDate, filter.fromDate) : undefined
    );

    const [sessions, members, records] = await Promise.all([
        db.query.classSessions.findMany({
            where: sessionFilter,
            columns: { id: true, topic: true, sessionDate: true, isOpen: true },
            orderBy: [asc(classSessions.sessionDate), asc(classSessions.createdAt)],
            with: {
                class: {
                    columns: { id: true, divisionId: true, batchId: true, semesterId: true },
                    with: { batch: { columns: { code: true } } },
                },
            },
        }),
        db.query.users.findMany({
            where: filter.userId ? eq(users.id, filter.userId) : undefined,
            columns: {
                id: true,
                fullName: true,
                barcodeId: true,
                divisionId: true,
                batchId: true,
                batch: true,
                isActive: true,
                createdAt: true,
            },
            orderBy: asc(users.fullName),
        }),
        db
            .select({
                sessionId: attendances.sessionId,
                userId: attendances.userId,
                status: attendances.status,
            })
            .from(attendances)
            .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
            .where(
                and(sessionFilter, filter.userId ? eq(attendances.userId, filter.userId) : undefined)
            ),
    ]);

    return { sessions, members, records };
}
