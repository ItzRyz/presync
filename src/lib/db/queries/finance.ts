import { asc, desc, eq, sql } from "drizzle-orm";

import { db } from "../client";
import { cashTransactions, divisions, users } from "../schema";

export async function listCashTransactions(typeFilter?: "IN" | "OUT") {
    return db.query.cashTransactions.findMany({
        where: typeFilter ? eq(cashTransactions.type, typeFilter) : undefined,
        orderBy: [desc(cashTransactions.transactionDate), desc(cashTransactions.id)],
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
        orderBy: [asc(cashTransactions.transactionDate), asc(cashTransactions.id)],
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

        const dateObj = new Date(row.transactionDate);
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, "0");
        const monthKey = `${year}-${month}`;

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
    const [txRows, activeMembersResult] = await Promise.all([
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
            .orderBy(asc(cashTransactions.transactionDate), asc(cashTransactions.id)),
        db
            .select({ count: sql<number>`count(*)::int` })
            .from(users)
            .where(eq(users.isActive, true)),
    ]);

    const currentBalance = txRows.length > 0 ? txRows[txRows.length - 1].balanceAfter : 0;
    const totalActiveMembers = activeMembersResult[0]?.count ?? 0;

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
        totalActiveMembers,
        transactions,
    };
}

export type MemberDuesStatusRow = {
    id: string;
    fullName: string;
    barcodeId: string;
    divisionName: string | null;
    paidAmountThisMonth: number;
    paidCountThisMonth: number;
    lastPaidAt: string | null;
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
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const [activeMembers, allUsersRows, txRows] = await Promise.all([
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
            .orderBy(desc(cashTransactions.transactionDate), desc(cashTransactions.id)),
    ]);

    const userMap = new Map<string, { fullName: string; barcodeId: string }>();
    for (const u of allUsersRows) {
        userMap.set(u.id, { fullName: u.fullName, barcodeId: u.barcodeId });
    }

    const currentBalance = txRows.length > 0 ? txRows[0].balanceAfter : 0;

    let thisMonthIn = 0;
    let thisMonthOut = 0;
    let thisMonthTxCount = 0;

    const memberPaidMap = new Map<
        string,
        { amount: number; count: number; lastPaidAt: string | null }
    >();

    for (const row of txRows) {
        const d = new Date(row.transactionDate);
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
            thisMonthTxCount += 1;
            if (row.type === "IN") {
                thisMonthIn += row.amount;
                if (row.memberId) {
                    const prev = memberPaidMap.get(row.memberId) ?? {
                        amount: 0,
                        count: 0,
                        lastPaidAt: null,
                    };
                    prev.amount += row.amount;
                    prev.count += 1;
                    const iso = d.toISOString();
                    if (!prev.lastPaidAt || iso > prev.lastPaidAt) {
                        prev.lastPaidAt = iso;
                    }
                    memberPaidMap.set(row.memberId, prev);
                }
            } else {
                thisMonthOut += row.amount;
            }
        }
    }

    const members: MemberDuesStatusRow[] = activeMembers.map((m) => {
        const paid = memberPaidMap.get(m.id);
        return {
            id: m.id,
            fullName: m.fullName,
            barcodeId: m.barcodeId,
            divisionName: m.divisionName ?? null,
            paidAmountThisMonth: paid?.amount ?? 0,
            paidCountThisMonth: paid?.count ?? 0,
            lastPaidAt: paid?.lastPaidAt ?? null,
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
        recentTransactions,
    };
}
