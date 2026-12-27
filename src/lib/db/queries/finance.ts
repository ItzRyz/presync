import { and, asc, desc, eq, sql } from "drizzle-orm";

import { computeDues, DUES_CATEGORY, type DuesStatus } from "@/lib/dues";
import { wibMonthKey } from "@/lib/wib";
import { db } from "../client";
import { cashTransactions, divisions, duesMonths, users } from "../schema";

export async function listCashTransactions(typeFilter?: "IN" | "OUT") {
    return db.query.cashTransactions.findMany({
        where: typeFilter ? eq(cashTransactions.type, typeFilter) : undefined,
        orderBy: desc(cashTransactions.seq),
        limit: 200,
        with: {
            member: {
                columns: { id: true, fullName: true, barcodeId: true },
            },
            recorder: {
                columns: { id: true, fullName: true },
            },
        },
    });
}

export type MonthlyLedgerRow = {
    monthKey: string;
    totalIn: number;
    totalOut: number;
    netChange: number;
    closingBalance: number;
    txCount: number;
};

export async function getGeneralLedgerSummary() {
    // Urutkan kronologis dari awal untuk rekapitulasi bulanan & verifikasi running balance.
    const rows = await db.query.cashTransactions.findMany({
        orderBy: asc(cashTransactions.seq),
        with: {
            member: { columns: { fullName: true, barcodeId: true } },
            recorder: { columns: { fullName: true } },
        },
    });

    let totalIn = 0;
    let totalOut = 0;
    const monthlyMap = new Map<string, MonthlyLedgerRow>();

    for (const row of rows) {
        if (row.type === "IN") {
            totalIn += row.amount;
        } else {
            totalOut += row.amount;
        }

        const monthKey = wibMonthKey(row.transactionDate);

        const existing = monthlyMap.get(monthKey) ?? {
            monthKey,
            totalIn: 0,
            totalOut: 0,
            netChange: 0,
            closingBalance: 0,
            txCount: 0,
        };

        if (row.type === "IN") {
            existing.totalIn += row.amount;
            existing.netChange += row.amount;
        } else {
            existing.totalOut += row.amount;
            existing.netChange -= row.amount;
        }
        existing.closingBalance = row.balanceAfter;
        existing.txCount += 1;
        monthlyMap.set(monthKey, existing);
    }

    const currentBalance = rows.length > 0 ? rows[rows.length - 1].balanceAfter : 0;
    const monthlyRecap = Array.from(monthlyMap.values()).reverse();
    const recentEntries = [...rows].reverse().slice(0, 100);

    return {
        totalIn,
        totalOut,
        currentBalance,
        monthlyRecap,
        recentEntries,
    };
}

export async function listDuesCharges() {
    return db.select().from(duesMonths).orderBy(asc(duesMonths.month));
}

/** Status iuran per anggota aktif, atau satu anggota saja. */
export async function loadDuesStatuses(userId?: string): Promise<Map<string, DuesStatus>> {
    const [charges, members] = await Promise.all([
        listDuesCharges(),
        db
            .select({
                id: users.id,
                createdAt: users.createdAt,
                paid: sql<number>`coalesce(sum(${cashTransactions.amount}), 0)::int`,
            })
            .from(users)
            .leftJoin(
                cashTransactions,
                and(
                    eq(cashTransactions.memberId, users.id),
                    eq(cashTransactions.type, "IN"),
                    eq(cashTransactions.category, DUES_CATEGORY)
                )
            )
            .where(and(eq(users.isActive, true), userId ? eq(users.id, userId) : undefined))
            .groupBy(users.id),
    ]);

    const currentMonth = wibMonthKey(new Date());
    return new Map(
        members.map((m) => [m.id, computeDues(charges, wibMonthKey(m.createdAt), m.paid, currentMonth)])
    );
}

/**
 * Data kas untuk anggota: total per bulan, rincian pengeluaran, dan pembayaran milik sendiri.
 * Pembayaran orang lain hanya ikut dalam total, jadi tidak pernah sampai ke browser.
 */
export async function getMemberCashSummary(userId: string) {
    const [monthRows, expenses, ownPayments] = await Promise.all([
        db
            .select({
                monthKey: sql<string>`to_char(${cashTransactions.transactionDate} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')`,
                totalIn: sql<number>`coalesce(sum(${cashTransactions.amount}) filter (where ${cashTransactions.type} = 'IN'), 0)::int`,
                totalOut: sql<number>`coalesce(sum(${cashTransactions.amount}) filter (where ${cashTransactions.type} = 'OUT'), 0)::int`,
            })
            .from(cashTransactions)
            .groupBy(sql`1`)
            .orderBy(sql`1`),
        db.query.cashTransactions.findMany({
            where: eq(cashTransactions.type, "OUT"),
            orderBy: desc(cashTransactions.seq),
            limit: 100,
            columns: { id: true, category: true, description: true, amount: true, transactionDate: true },
        }),
        db.query.cashTransactions.findMany({
            where: and(eq(cashTransactions.type, "IN"), eq(cashTransactions.memberId, userId)),
            orderBy: desc(cashTransactions.seq),
            limit: 100,
            columns: { id: true, category: true, description: true, amount: true, transactionDate: true },
            with: { recorder: { columns: { fullName: true } } },
        }),
    ]);

    let totalIn = 0;
    let totalOut = 0;
    const months = monthRows.map((row) => {
        totalIn += row.totalIn;
        totalOut += row.totalOut;
        return { ...row, closingBalance: totalIn - totalOut };
    });

    return {
        totalIn,
        totalOut,
        currentBalance: totalIn - totalOut,
        months: months.reverse(),
        expenses,
        ownPayments,
    };
}

export type FinanceDashboardTransaction = {
    id: string;
    type: "IN" | "OUT";
    category: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    description: string;
    memberId: string | null;
    memberName: string | null;
    memberBatch: string | null;
    memberBatchId: string | null;
    semesterId: string | null;
    transactionDate: string;
};

export async function getFinanceDashboardData() {
    const [txRows, duesStatuses] = await Promise.all([
        db
            .select({
                id: cashTransactions.id,
                type: cashTransactions.type,
                category: cashTransactions.category,
                amount: cashTransactions.amount,
                balanceBefore: cashTransactions.balanceBefore,
                balanceAfter: cashTransactions.balanceAfter,
                description: cashTransactions.description,
                memberId: cashTransactions.memberId,
                memberName: users.fullName,
                memberBatch: users.batch,
                memberBatchId: users.batchId,
                semesterId: cashTransactions.semesterId,
                transactionDate: cashTransactions.transactionDate,
            })
            .from(cashTransactions)
            .leftJoin(users, eq(cashTransactions.memberId, users.id))
            .orderBy(asc(cashTransactions.seq)),
        loadDuesStatuses(),
    ]);

    const currentBalance = txRows.length > 0 ? txRows[txRows.length - 1].balanceAfter : 0;
    const billed = [...duesStatuses.values()].filter((d) => d.state !== "NOT_BILLED");

    const transactions: FinanceDashboardTransaction[] = txRows.map((row) => ({
        id: row.id,
        type: row.type,
        category: row.category,
        amount: row.amount,
        balanceBefore: row.balanceBefore,
        balanceAfter: row.balanceAfter,
        description: row.description,
        memberId: row.memberId,
        memberName: row.memberName,
        memberBatch: row.memberBatch,
        memberBatchId: row.memberBatchId,
        semesterId: row.semesterId,
        transactionDate: new Date(row.transactionDate).toISOString(),
    }));

    return {
        currentBalance,
        duesBilledCount: billed.length,
        duesPaidCount: billed.filter((d) => d.state === "PAID").length,
        transactions,
    };
}

export type MemberDuesStatusRow = {
    id: string;
    fullName: string;
    barcodeId: string;
    divisionName: string | null;
    duesState: DuesStatus["state"];
    duesOwed: number;
};

export type RecentDuesTransactionRow = {
    id: string;
    type: "IN" | "OUT";
    category: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    description: string;
    transactionDate: string;
    memberName: string | null;
    memberBarcodeId: string | null;
    recorderName: string | null;
};

export async function getFinanceDuesWorkspaceData() {
    const currentMonth = wibMonthKey(new Date());

    const [duesStatuses, charges, activeMembers, allUsersRows, txRows] = await Promise.all([
        loadDuesStatuses(),
        listDuesCharges(),
        db
            .select({
                id: users.id,
                fullName: users.fullName,
                barcodeId: users.barcodeId,
                divisionName: divisions.name,
            })
            .from(users)
            .leftJoin(divisions, eq(users.divisionId, divisions.id))
            .where(eq(users.isActive, true))
            .orderBy(asc(users.fullName)),
        db
            .select({
                id: users.id,
                fullName: users.fullName,
                barcodeId: users.barcodeId,
            })
            .from(users),
        db
            .select({
                id: cashTransactions.id,
                type: cashTransactions.type,
                category: cashTransactions.category,
                amount: cashTransactions.amount,
                balanceBefore: cashTransactions.balanceBefore,
                balanceAfter: cashTransactions.balanceAfter,
                description: cashTransactions.description,
                memberId: cashTransactions.memberId,
                recordedBy: cashTransactions.recordedBy,
                transactionDate: cashTransactions.transactionDate,
            })
            .from(cashTransactions)
            .orderBy(desc(cashTransactions.seq)),
    ]);

    const userMap = new Map<string, { fullName: string; barcodeId: string }>();
    for (const u of allUsersRows) {
        userMap.set(u.id, { fullName: u.fullName, barcodeId: u.barcodeId });
    }

    const currentBalance = txRows.length > 0 ? txRows[0].balanceAfter : 0;

    let thisMonthIn = 0;
    let thisMonthOut = 0;
    let thisMonthTxCount = 0;

    for (const row of txRows) {
        const d = new Date(row.transactionDate);
        if (wibMonthKey(d) === currentMonth) {
            thisMonthTxCount += 1;
            if (row.type === "IN") {
                thisMonthIn += row.amount;
            } else {
                thisMonthOut += row.amount;
            }
        }
    }

    const members: MemberDuesStatusRow[] = activeMembers.map((m) => {
        const dues = duesStatuses.get(m.id);
        return {
            id: m.id,
            fullName: m.fullName,
            barcodeId: m.barcodeId,
            divisionName: m.divisionName ?? null,
            duesState: dues?.state ?? "NOT_BILLED",
            duesOwed: dues?.owed ?? 0,
        };
    });

    const recentTransactions: RecentDuesTransactionRow[] = txRows.slice(0, 12).map((row) => {
        const memberInfo = row.memberId ? userMap.get(row.memberId) : null;
        const recorderInfo = userMap.get(row.recordedBy);
        return {
            id: row.id,
            type: row.type,
            category: row.category,
            amount: row.amount,
            balanceBefore: row.balanceBefore,
            balanceAfter: row.balanceAfter,
            description: row.description,
            transactionDate: new Date(row.transactionDate).toISOString(),
            memberName: memberInfo?.fullName ?? null,
            memberBarcodeId: memberInfo?.barcodeId ?? null,
            recorderName: recorderInfo?.fullName ?? null,
        };
    });

    return {
        currentBalance,
        thisMonthIn,
        thisMonthOut,
        thisMonthTxCount,
        members,
        charges,
        currentCharge: charges.find((c) => c.month === currentMonth)?.amount ?? null,
        recentTransactions,
    };
}
