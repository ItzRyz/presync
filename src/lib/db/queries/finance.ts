import { asc, desc, eq, sql } from "drizzle-orm";

import { db } from "../client";
import { cashTransactions, users } from "../schema";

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
        transactionDate: new Date(row.transactionDate).toISOString(),
    }));

    return {
        currentBalance,
        totalActiveMembers,
        transactions,
    };
}
