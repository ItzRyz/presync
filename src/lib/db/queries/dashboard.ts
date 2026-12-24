import { gte, eq, sql } from 'drizzle-orm';
import { wibMonthKey } from '@/lib/wib';
import { db } from '../client';
import { attendances, cashTransactions, classSessions, users } from '../schema';

export interface MonthlyActivityTrend {
    key: string; // YYYY-MM
    month: string; // e.g. 'Nov'
    fullLabel: string; // e.g. 'Nov 2026'
    cashIn: number;
    cashOut: number;
    txInCount: number;
    txOutCount: number;
    presentCount: number;
    sessionCount: number;
    attendanceRate: number; // 0..100
}

export interface DashboardActivityTrendsResult {
    months: MonthlyActivityTrend[];
    cashInMomPct: number;
    cashOutMomPct: number;
}

const MONTH_LABELS_ID = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Ags',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

function computeMomPct(current: number, previous: number): number {
    if (previous === 0) {
        return current > 0 ? 100 : 0;
    }
    return Math.round(((current - previous) / previous) * 100);
}

export async function getDashboardMonthlyTrends(
    monthCount = 12
): Promise<DashboardActivityTrendsResult> {
    const [nowYear, nowMonth] = wibMonthKey(new Date()).split('-').map(Number);
    const startMonthDate = new Date(Date.UTC(nowYear, nowMonth - monthCount, 1));
    const startDateStr = startMonthDate.toISOString().slice(0, 10);

    const [cashRows, attendanceRows, activeUserRows] = await Promise.all([
        db
            .select({
                ym: sql<string>`to_char(${cashTransactions.transactionDate} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')`,
                totalIn: sql<number>`coalesce(sum(case when ${cashTransactions.type} = 'IN' then ${cashTransactions.amount} else 0 end), 0)::int`,
                totalOut: sql<number>`coalesce(sum(case when ${cashTransactions.type} = 'OUT' then ${cashTransactions.amount} else 0 end), 0)::int`,
                txInCount: sql<number>`count(*) filter (where ${cashTransactions.type} = 'IN')::int`,
                txOutCount: sql<number>`count(*) filter (where ${cashTransactions.type} = 'OUT')::int`,
            })
            .from(cashTransactions)
            .where(gte(cashTransactions.transactionDate, new Date(`${startDateStr}T00:00:00+07:00`)))
            .groupBy(sql`1`),
        db
            .select({
                ym: sql<string>`to_char(${classSessions.sessionDate}::timestamp, 'YYYY-MM')`,
                sessionCount: sql<number>`count(distinct ${classSessions.id})::int`,
                presentCount: sql<number>`count(distinct case when ${attendances.status} in ('PRESENT', 'LATE') then ${attendances.id} end)::int`,
            })
            .from(classSessions)
            .leftJoin(attendances, eq(classSessions.id, attendances.sessionId))
            .where(gte(classSessions.sessionDate, startDateStr))
            .groupBy(sql`1`),
        db
            .select({
                activeCount: sql<number>`count(*) filter (where ${users.isActive} = true)::int`,
            })
            .from(users),
    ]);

    const cashMap = new Map(cashRows.map((r) => [r.ym, r]));
    const attMap = new Map(attendanceRows.map((r) => [r.ym, r]));
    const activeMembers = Math.max(1, activeUserRows[0]?.activeCount ?? 1);

    const months: MonthlyActivityTrend[] = [];
    for (let i = 0; i < monthCount; i++) {
        const d = new Date(Date.UTC(nowYear, nowMonth - monthCount + i, 1));
        const year = d.getUTCFullYear();
        const monthIdx = d.getUTCMonth();
        const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
        const label = MONTH_LABELS_ID[monthIdx] ?? String(monthIdx + 1);

        const cash = cashMap.get(key);
        const att = attMap.get(key);

        const sessionCount = att?.sessionCount ?? 0;
        const presentCount = att?.presentCount ?? 0;
        const expectedTotal = sessionCount * activeMembers;
        const attendanceRate =
            expectedTotal > 0 ? Math.min(100, Math.round((presentCount / expectedTotal) * 100)) : 0;

        months.push({
            key,
            month: label,
            fullLabel: `${label} ${year}`,
            cashIn: cash?.totalIn ?? 0,
            cashOut: cash?.totalOut ?? 0,
            txInCount: cash?.txInCount ?? 0,
            txOutCount: cash?.txOutCount ?? 0,
            presentCount,
            sessionCount,
            attendanceRate,
        });
    }

    const latest = months[months.length - 1];
    const prev = months[months.length - 2];

    return {
        months,
        cashInMomPct: computeMomPct(latest?.cashIn ?? 0, prev?.cashIn ?? 0),
        cashOutMomPct: computeMomPct(latest?.cashOut ?? 0, prev?.cashOut ?? 0),
    };
}
