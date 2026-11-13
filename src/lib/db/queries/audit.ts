import { and, count, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { db } from '../client';
import { auditLogs } from '../schema';

export interface AuditLogFilterParams {
    module?: string;
    action?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export interface AuditLogRow {
    id: string;
    actorId: string | null;
    actorName: string | null;
    actorEmail: string | null;
    module: string;
    action: string;
    entityType: string;
    entityId: string | null;
    summary: string;
    beforeData: Record<string, unknown> | null;
    afterData: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
}

export interface AuditLogStats {
    totalLogs: number;
    todayLogs: number;
    uniqueActors: number;
    authLogs: number;
}

export async function getAuditLogs(params: AuditLogFilterParams = {}) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [];

    if (params.module && params.module !== 'ALL') {
        conditions.push(eq(auditLogs.module, params.module));
    }

    if (params.action && params.action !== 'ALL') {
        conditions.push(eq(auditLogs.action, params.action));
    }

    if (params.search && params.search.trim()) {
        const pattern = `%${params.search.trim()}%`;
        conditions.push(
            or(
                ilike(auditLogs.summary, pattern),
                ilike(auditLogs.actorName, pattern),
                ilike(auditLogs.actorEmail, pattern),
                ilike(auditLogs.entityType, pattern),
                ilike(auditLogs.entityId, pattern)
            )
        );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalResult] = await Promise.all([
        db
            .select()
            .from(auditLogs)
            .where(whereClause)
            .orderBy(desc(auditLogs.createdAt))
            .limit(limit)
            .offset(offset),
        db
            .select({ total: count() })
            .from(auditLogs)
            .where(whereClause),
    ]);

    const total = Number(totalResult[0]?.total ?? 0);

    return {
        logs: rows as AuditLogRow[],
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
    };
}

export async function getAuditLogStats(): Promise<AuditLogStats> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [totalRes, todayRes, actorsRes, authRes] = await Promise.all([
        db.select({ total: count() }).from(auditLogs),
        db
            .select({ total: count() })
            .from(auditLogs)
            .where(gte(auditLogs.createdAt, startOfToday)),
        db
            .select({
                total: sql<number>`count(distinct ${auditLogs.actorId})`,
            })
            .from(auditLogs),
        db
            .select({ total: count() })
            .from(auditLogs)
            .where(eq(auditLogs.module, 'AUTH')),
    ]);

    return {
        totalLogs: Number(totalRes[0]?.total ?? 0),
        todayLogs: Number(todayRes[0]?.total ?? 0),
        uniqueActors: Number(actorsRes[0]?.total ?? 0),
        authLogs: Number(authRes[0]?.total ?? 0),
    };
}

