import { asc, desc, eq } from "drizzle-orm";

import { db } from "../client";
import { cashTransactions } from "../schema";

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
