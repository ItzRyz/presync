import { desc, eq, isNull, sql } from 'drizzle-orm';
import { CACHE_KEYS, CACHE_TTL, getOrSetCache } from '@/lib/cache/redis';
import { db } from '../client';
import {
    batchSemesters,
    batches,
    cashTransactions,
    classes,
    semesters,
} from '../schema';

export interface SemesterRecord {
    id: string;
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
    isArchived: boolean;
    createdAt: Date;
}

export interface SemesterWithStats extends SemesterRecord {
    classCount: number;
    transactionCount: number;
    linkedBatchCount: number;
}

/**
 * Pastikan minimal 1 semester awal tersedia ("Ganjil 2026/2027") dan
 * backfill data kelas/kas lama yang belum memiliki semester_id.
 */
export async function ensureDefaultSemesterSeeded(): Promise<SemesterRecord | null> {
    const existing = await db
        .select()
        .from(semesters)
        .orderBy(desc(semesters.isActive), desc(semesters.startDate))
        .limit(1);

    if (existing.length > 0) {
        const active = await db
            .select()
            .from(semesters)
            .where(eq(semesters.isActive, true))
            .limit(1);
        return active[0] ?? existing[0];
    }

    const [created] = await db
        .insert(semesters)
        .values({
            code: '2026-1',
            name: 'Ganjil 2026/2027',
            startDate: '2026-08-01',
            endDate: '2027-01-31',
            isActive: true,
            isArchived: false,
        })
        .onConflictDoNothing({ target: semesters.code })
        .returning();

    if (!created) {
        const fallback = await db.select().from(semesters).limit(1);
        return fallback[0] ?? null;
    }

    // Backfill data existing yang belum punya semester_id + tautkan batch aktif awal
    await Promise.all([
        db.update(classes).set({ semesterId: created.id }).where(isNull(classes.semesterId)),
        db
            .update(cashTransactions)
            .set({ semesterId: created.id })
            .where(isNull(cashTransactions.semesterId)),
    ]);

    const existingBatches = await db.select({ id: batches.id }).from(batches);
    if (existingBatches.length > 0) {
        await db
            .insert(batchSemesters)
            .values(
                existingBatches.map((b) => ({
                    batchId: b.id,
                    semesterId: created.id,
                }))
            )
            .onConflictDoNothing();
    }

    return created;
}

export async function getActiveSemester(): Promise<SemesterRecord | null> {
    const semester = await getOrSetCache<SemesterRecord | null>(
        CACHE_KEYS.ACTIVE_SEMESTER,
        CACHE_TTL.MASTER_DATA,
        async () => {
            const [active] = await db
                .select()
                .from(semesters)
                .where(eq(semesters.isActive, true))
                .orderBy(desc(semesters.startDate))
                .limit(1);
            return active ?? null;
        }
    );

    if (!semester) return null;
    return {
        ...semester,
        createdAt: new Date(semester.createdAt),
    };
}

export async function listSemesters(): Promise<SemesterRecord[]> {
    return db
        .select()
        .from(semesters)
        .orderBy(desc(semesters.isActive), desc(semesters.startDate));
}

export async function listSemestersWithStats(): Promise<SemesterWithStats[]> {
    const rows = await db
        .select({
            id: semesters.id,
            code: semesters.code,
            name: semesters.name,
            startDate: semesters.startDate,
            endDate: semesters.endDate,
            isActive: semesters.isActive,
            isArchived: semesters.isArchived,
            createdAt: semesters.createdAt,
            classCount: sql<number>`(SELECT count(*)::int FROM classes c WHERE c.semester_id = ${semesters.id})`,
            transactionCount: sql<number>`(SELECT count(*)::int FROM cash_transactions ct WHERE ct.semester_id = ${semesters.id})`,
            linkedBatchCount: sql<number>`(SELECT count(*)::int FROM batch_semesters bs WHERE bs.semester_id = ${semesters.id})`,
        })
        .from(semesters)
        .orderBy(desc(semesters.isActive), desc(semesters.startDate));

    return rows;
}

