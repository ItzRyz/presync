import { asc, desc, eq, sql } from 'drizzle-orm';
import { CACHE_KEYS, CACHE_TTL, getOrSetCache } from '@/lib/cache/redis';
import { db } from '../client';
import {
    appMenus,
    attendances,
    batches,
    batchSemesters,
    cashTransactions,
    classes,
    classSessions,
    divisions,
    roleMenuPermissions,
    roles,
    semesters,
    userMenuPermissions,
    userRoles,
    users,
} from '../schema';

export async function getAdminOverviewStats() {
    const [
        userCounts,
        roleCountRows,
        divisionCountRows,
        classCountRows,
        sessionCountRows,
        cashSummaryRows,
        divisionStatsRows,
        recentUsersRows,
        roleDistributionRows,
        menuCountRows,
        overrideCountRows,
        recentSessionsRows,
        recentCashRows,
    ] = await Promise.all([
        db
            .select({
                total: sql<number>`count(*)::int`,
                active: sql<number>`count(*) filter (where ${users.isActive} = true)::int`,
            })
            .from(users),
        db.select({ total: sql<number>`count(*)::int` }).from(roles),
        db.select({ total: sql<number>`count(*)::int` }).from(divisions),
        db
            .select({
                total: sql<number>`count(*)::int`,
                active: sql<number>`count(*) filter (where ${classes.isActive} = true)::int`,
            })
            .from(classes),
        db
            .select({
                total: sql<number>`count(*)::int`,
                open: sql<number>`count(*) filter (where ${classSessions.isOpen} = true)::int`,
            })
            .from(classSessions),
        db
            .select({
                totalTx: sql<number>`count(*)::int`,
                totalIn: sql<number>`coalesce(sum(case when ${cashTransactions.type} = 'IN' then ${cashTransactions.amount} else 0 end), 0)::int`,
                totalOut: sql<number>`coalesce(sum(case when ${cashTransactions.type} = 'OUT' then ${cashTransactions.amount} else 0 end), 0)::int`,
            })
            .from(cashTransactions),
        db
            .select({
                id: divisions.id,
                code: divisions.code,
                name: divisions.name,
                prefixCode: divisions.prefixCode,
                memberCount: sql<number>`count(${users.id})::int`,
            })
            .from(divisions)
            .leftJoin(users, eq(divisions.id, users.divisionId))
            .groupBy(divisions.id)
            .orderBy(asc(divisions.prefixCode)),
        db
            .select({
                id: users.id,
                fullName: users.fullName,
                email: users.email,
                barcodeId: users.barcodeId,
                isActive: users.isActive,
                createdAt: users.createdAt,
                divisionName: divisions.name,
            })
            .from(users)
            .leftJoin(divisions, eq(users.divisionId, divisions.id))
            .orderBy(desc(users.createdAt))
            .limit(6),
        db
            .select({
                id: roles.id,
                code: roles.code,
                name: roles.name,
                userCount: sql<number>`count(distinct ${userRoles.userId})::int`,
                menuCount: sql<number>`count(distinct case when ${roleMenuPermissions.canAccess} = true then ${roleMenuPermissions.menuId} end)::int`,
            })
            .from(roles)
            .leftJoin(userRoles, eq(roles.id, userRoles.roleId))
            .leftJoin(roleMenuPermissions, eq(roles.id, roleMenuPermissions.roleId))
            .groupBy(roles.id)
            .orderBy(asc(roles.code)),
        db
            .select({
                total: sql<number>`count(*)::int`,
                active: sql<number>`count(*) filter (where ${appMenus.isActive} = true)::int`,
            })
            .from(appMenus),
        db
            .select({
                total: sql<number>`count(*)::int`,
            })
            .from(userMenuPermissions),
        db
            .select({
                id: classSessions.id,
                classId: classSessions.classId,
                topic: classSessions.topic,
                sessionDate: classSessions.sessionDate,
                isOpen: classSessions.isOpen,
                className: classes.name,
                attendanceCount: sql<number>`count(${attendances.id})::int`,
            })
            .from(classSessions)
            .innerJoin(classes, eq(classSessions.classId, classes.id))
            .leftJoin(attendances, eq(classSessions.id, attendances.sessionId))
            .groupBy(classSessions.id, classes.name)
            .orderBy(
                desc(classSessions.isOpen),
                desc(classSessions.sessionDate),
                desc(classSessions.createdAt)
            )
            .limit(4),
        db
            .select({
                id: cashTransactions.id,
                type: cashTransactions.type,
                category: cashTransactions.category,
                amount: cashTransactions.amount,
                description: cashTransactions.description,
                transactionDate: cashTransactions.transactionDate,
            })
            .from(cashTransactions)
            .orderBy(desc(cashTransactions.transactionDate))
            .limit(4),
    ]);

    const u = userCounts[0] ?? { total: 0, active: 0 };
    const c = classCountRows[0] ?? { total: 0, active: 0 };
    const s = sessionCountRows[0] ?? { total: 0, open: 0 };
    const tx = cashSummaryRows[0] ?? { totalTx: 0, totalIn: 0, totalOut: 0 };
    const m = menuCountRows[0] ?? { total: 0, active: 0 };

    return {
        usersTotal: u.total,
        usersActive: u.active,
        rolesTotal: roleCountRows[0]?.total ?? 0,
        divisionsTotal: divisionCountRows[0]?.total ?? 0,
        classesTotal: c.total,
        classesActive: c.active,
        sessionsTotal: s.total,
        sessionsOpen: s.open,
        cashTxTotal: tx.totalTx,
        cashBalance: tx.totalIn - tx.totalOut,
        cashTotalIn: tx.totalIn,
        cashTotalOut: tx.totalOut,
        menusTotal: m.total,
        menusActive: m.active,
        userOverridesTotal: overrideCountRows[0]?.total ?? 0,
        divisionDistribution: divisionStatsRows,
        recentUsers: recentUsersRows,
        roleDistribution: roleDistributionRows,
        recentSessions: recentSessionsRows,
        recentCash: recentCashRows,
    };
}

export async function listRolesWithUsageCount() {
    const rows = await db
        .select({
            id: roles.id,
            code: roles.code,
            name: roles.name,
            description: roles.description,
            userCount: sql<number>`count(${userRoles.userId})::int`,
        })
        .from(roles)
        .leftJoin(userRoles, eq(roles.id, userRoles.roleId))
        .groupBy(roles.id)
        .orderBy(asc(roles.code));

    return rows;
}

export async function listDivisionsWithStats() {
    const userCounts = await db
        .select({
            divisionId: users.divisionId,
            count: sql<number>`count(*)::int`,
        })
        .from(users)
        .groupBy(users.divisionId);

    const classCounts = await db
        .select({
            divisionId: classes.divisionId,
            count: sql<number>`count(*)::int`,
        })
        .from(classes)
        .groupBy(classes.divisionId);

    const divRows = await db.select().from(divisions).orderBy(asc(divisions.prefixCode));

    const userMap = new Map(userCounts.map((r) => [r.divisionId, r.count]));
    const classMap = new Map(classCounts.map((r) => [r.divisionId, r.count]));

    return divRows.map((d) => ({
        id: d.id,
        code: d.code,
        prefixCode: d.prefixCode,
        name: d.name,
        description: d.description,
        createdAt: d.createdAt,
        userCount: userMap.get(d.id) ?? 0,
        classCount: classMap.get(d.id) ?? 0,
    }));
}

export async function listAdminClassesWithStats() {
    const rows = await db
        .select({
            id: classes.id,
            name: classes.name,
            description: classes.description,
            dayOfWeek: classes.dayOfWeek,
            startTime: classes.startTime,
            endTime: classes.endTime,
            isActive: classes.isActive,
            divisionId: classes.divisionId,
            divisionName: divisions.name,
            sessionCount: sql<number>`count(${classSessions.id})::int`,
        })
        .from(classes)
        .leftJoin(divisions, eq(classes.divisionId, divisions.id))
        .leftJoin(classSessions, eq(classes.id, classSessions.classId))
        .groupBy(classes.id, divisions.id)
        .orderBy(asc(classes.name));

    return rows;
}

export async function listAdminSessionsRecent(limit = 60) {
    return db
        .select({
            id: classSessions.id,
            topic: classSessions.topic,
            sessionDate: classSessions.sessionDate,
            isOpen: classSessions.isOpen,
            classId: classSessions.classId,
            className: classes.name,
            divisionName: divisions.name,
            attendanceCount: sql<number>`count(${attendances.id})::int`,
        })
        .from(classSessions)
        .leftJoin(classes, eq(classSessions.classId, classes.id))
        .leftJoin(divisions, eq(classes.divisionId, divisions.id))
        .leftJoin(attendances, eq(classSessions.id, attendances.sessionId))
        .groupBy(classSessions.id, classes.id, divisions.id)
        .orderBy(desc(classSessions.sessionDate), desc(classSessions.createdAt))
        .limit(limit);
}

export async function listAdminAttendancesRecent(limit = 100) {
    return db
        .select({
            id: attendances.id,
            status: attendances.status,
            scanMethod: attendances.scanMethod,
            scannedAt: attendances.scannedAt,
            userName: users.fullName,
            userBarcodeId: users.barcodeId,
            sessionTopic: classSessions.topic,
            sessionDate: classSessions.sessionDate,
            className: classes.name,
        })
        .from(attendances)
        .innerJoin(users, eq(attendances.userId, users.id))
        .innerJoin(classSessions, eq(attendances.sessionId, classSessions.id))
        .innerJoin(classes, eq(classSessions.classId, classes.id))
        .orderBy(desc(attendances.scannedAt))
        .limit(limit);
}

export async function listAdminCashTransactionsRecent(limit = 100) {
    return db
        .select({
            id: cashTransactions.id,
            type: cashTransactions.type,
            category: cashTransactions.category,
            amount: cashTransactions.amount,
            balanceBefore: cashTransactions.balanceBefore,
            balanceAfter: cashTransactions.balanceAfter,
            description: cashTransactions.description,
            transactionDate: cashTransactions.transactionDate,
            memberName: users.fullName,
        })
        .from(cashTransactions)
        .leftJoin(users, eq(cashTransactions.memberId, users.id))
        .orderBy(desc(cashTransactions.transactionDate))
        .limit(limit);
}

const DEFAULT_BATCH_DEFS = [
    { code: '01', name: 'Batch 01', batchType: 'REGULAR' as const, description: 'Angkatan awal / default sistem (1,5 semester)' },
    { code: '03', name: 'Batch 03', batchType: 'REGULAR' as const, description: 'Angkatan reguler 03 (1,5 semester)' },
    { code: '3.5', name: 'Batch 3.5', batchType: 'ICC' as const, description: 'Sub-batch 3.5 (2 bulan)' },
    { code: '03-ICC', name: 'Batch 03-ICC', batchType: 'ICC' as const, description: 'Angkatan 03 kelas ICC (2 bulan)' },
];

export async function ensureDefaultBatches() {
    const existing = await db.select({ id: batches.id }).from(batches).limit(1);
    if (existing.length === 0) {
        await db.insert(batches).values(DEFAULT_BATCH_DEFS).onConflictDoNothing();
        // Sinkronkan batch_id user existing yang sudah punya kode batch
        await db.execute(
            sql`UPDATE users u SET batch_id = b.id FROM batches b WHERE u.batch = b.code AND u.batch_id IS NULL`
        );
    }
}

export async function listBatches() {
    return getOrSetCache(CACHE_KEYS.BATCHES, CACHE_TTL.MASTER_DATA, () =>
        db
            .select({
                id: batches.id,
                code: batches.code,
                name: batches.name,
                batchType: batches.batchType,
                isActive: batches.isActive,
            })
            .from(batches)
            .orderBy(asc(batches.code))
    );
}

export async function listBatchesWithStats() {
    const [batchRows, pivotRows] = await Promise.all([
        db
            .select({
                id: batches.id,
                code: batches.code,
                name: batches.name,
                batchType: batches.batchType,
                startDate: batches.startDate,
                endDate: batches.endDate,
                description: batches.description,
                isActive: batches.isActive,
                createdAt: batches.createdAt,
                memberCount: sql<number>`count(${users.id})::int`,
            })
            .from(batches)
            .leftJoin(users, eq(batches.code, users.batch))
            .groupBy(batches.id)
            .orderBy(asc(batches.code)),
        db
            .select({
                batchId: batchSemesters.batchId,
                semesterId: semesters.id,
                semesterName: semesters.name,
                semesterCode: semesters.code,
            })
            .from(batchSemesters)
            .innerJoin(semesters, eq(batchSemesters.semesterId, semesters.id)),
    ]);

    const semMap = new Map<string, { id: string; code: string; name: string }[]>();
    for (const row of pivotRows) {
        const list = semMap.get(row.batchId) ?? [];
        list.push({ id: row.semesterId, code: row.semesterCode, name: row.semesterName });
        semMap.set(row.batchId, list);
    }

    return batchRows.map((b) => ({
        ...b,
        linkedSemesters: semMap.get(b.id) ?? [],
    }));
}

