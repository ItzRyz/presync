import { connection } from 'next/server';
import {
    listAdminAttendancesRecent,
    listAdminCashTransactionsRecent,
    listAdminClassesWithStats,
    listAdminSessionsRecent,
} from '@/lib/db/queries';
import { requireMenuAccess } from '@/lib/rbac';
import { OperationsClient } from '@/components/admin/operations-client';

export const instant = false;

export default async function AdminOperationsPage() {
    await connection();
    await requireMenuAccess('admin.operations');

    const [classes, sessions, attendances, cashTransactions] = await Promise.all([
        listAdminClassesWithStats(),
        listAdminSessionsRecent(60),
        listAdminAttendancesRecent(100),
        listAdminCashTransactionsRecent(100),
    ]);

    return (
        <OperationsClient
            classes={classes}
            sessions={sessions}
            attendances={attendances}
            cashTransactions={cashTransactions}
        />
    );
}

