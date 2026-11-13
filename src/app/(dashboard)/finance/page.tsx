import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getFinanceDashboardData } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { FinanceDashboardClient } from '@/components/finance/finance-dashboard-client';

export const instant = false;

export default async function FinanceDashboardPage() {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canManageFinance = hasAnyRole(user.roles, ['TREASURER', 'ADMIN']);
    const data = await getFinanceDashboardData();

    return (
        <FinanceDashboardClient
            currentBalance={data.currentBalance}
            totalActiveMembers={data.totalActiveMembers}
            transactions={data.transactions}
            canManageFinance={canManageFinance}
            referenceDateIso={new Date().toISOString()}
        />
    );
}

