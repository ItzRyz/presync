import { desc, eq } from "drizzle-orm";

import { db } from "../client";
import { attendances } from "../schema";

const HISTORY_LIMIT = 100;

const historyRelations = {
    session: {
        columns: { topic: true, sessionDate: true },
        with: {
            class: {
                columns: { name: true },
                with: { division: { columns: { name: true } } },
            },
        },
    },
    user: { columns: { fullName: true, barcodeId: true } },
} as const;

export async function listAttendanceHistoryForUser(userId: string) {
    return db.query.attendances.findMany({
        where: eq(attendances.userId, userId),
        orderBy: desc(attendances.scannedAt),
        limit: HISTORY_LIMIT,
        with: historyRelations,
    });
}

export async function listRecentAttendanceHistory() {
    return db.query.attendances.findMany({
        orderBy: desc(attendances.scannedAt),
        limit: HISTORY_LIMIT,
        with: historyRelations,
    });
}
