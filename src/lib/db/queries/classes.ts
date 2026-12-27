import { and, asc, desc, eq } from "drizzle-orm";

import { CACHE_KEYS, CACHE_TTL, getOrSetCache } from "@/lib/cache/redis";
import { db } from "../client";
import { attendances, classes, classSessions, divisions } from "../schema";

export async function listDivisions() {
    const rows = await getOrSetCache(
        CACHE_KEYS.DIVISIONS,
        CACHE_TTL.MASTER_DATA,
        () =>
            db.query.divisions.findMany({
                orderBy: asc(divisions.prefixCode),
            })
    );

    return rows.map((row) => ({
        ...row,
        createdAt: new Date(row.createdAt),
    }));
}

export async function listClassesWithDivision(filters?: {
    semesterId?: string;
    batchId?: string;
}) {
    const conditions = [];
    if (filters?.semesterId && filters.semesterId !== "ALL") {
        conditions.push(eq(classes.semesterId, filters.semesterId));
    }
    if (filters?.batchId && filters.batchId !== "ALL") {
        conditions.push(eq(classes.batchId, filters.batchId));
    }

    return db.query.classes.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: { division: true, semester: true, batch: true },
        orderBy: [asc(classes.dayOfWeek), asc(classes.startTime)],
    });
}

/** `onlyUserId` membatasi catatan kehadiran ke satu orang, untuk yang tidak mengelola kelas. */
export async function findClassWithSessions(classId: string, onlyUserId?: string) {
    return db.query.classes.findFirst({
        where: eq(classes.id, classId),
        with: {
            division: true,
            batch: { columns: { code: true } },
            sessions: {
                orderBy: desc(classSessions.sessionDate),
                with: {
                    attendances: {
                        where: onlyUserId ? eq(attendances.userId, onlyUserId) : undefined,
                        orderBy: desc(attendances.scannedAt),
                        columns: {
                            id: true,
                            status: true,
                            scanMethod: true,
                            scannedAt: true,
                        },
                        with: {
                            user: {
                                columns: {
                                    id: true,
                                    fullName: true,
                                    barcodeId: true,
                                    divisionId: true,
                                    batchId: true,
                                    batch: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    });
}

/** Sesi yang sedang dibuka, untuk dipilih operator di halaman scan. */
export async function listOpenSessions() {
    return db.query.classSessions.findMany({
        where: eq(classSessions.isOpen, true),
        orderBy: desc(classSessions.sessionDate),
        with: {
            class: { with: { division: true, batch: { columns: { code: true } } } },
            attendances: { columns: { userId: true } },
        },
    });
}
