import { connection } from 'next/server';
import { getFinanceDashboardData } from '@/lib/db/queries';
import { getAllowedMenuKeysForUser, requireMenuAccess } from '@/lib/rbac';
import { FinanceDashboardClient } from '@/components/finance/finance-dashboard-client';

export const instant = false;

export default async function FinanceDashboardPage() {
    await connection();
    const user = await requireMenuAccess('finance.dashboard');
    const allowedMenus = await getAllowedMenuKeysForUser(user.id, user.roles);
    const canManageFinance = allowedMenus.includes('finance.dues');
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

