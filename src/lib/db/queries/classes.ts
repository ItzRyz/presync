import { asc, desc, eq } from "drizzle-orm";

import { db } from "../client";
import { attendances, classes, classSessions, divisions } from "../schema";

export async function listDivisions() {
    return db.query.divisions.findMany({
        orderBy: asc(divisions.prefixCode),
    });
}

export async function listClassesWithDivision() {
    return db.query.classes.findMany({
        with: { division: true },
        orderBy: [asc(classes.dayOfWeek), asc(classes.startTime)],
    });
}

export async function findClassWithSessions(classId: string) {
    return db.query.classes.findFirst({
        where: eq(classes.id, classId),
        with: {
            division: true,
            sessions: {
                orderBy: desc(classSessions.sessionDate),
                with: {
                    attendances: {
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
            class: { with: { division: true } },
        },
    });
}
