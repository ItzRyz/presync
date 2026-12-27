import { connection } from 'next/server';
import { getFinanceDuesWorkspaceData } from '@/lib/db/queries';
import { requirePayerAccess } from '@/lib/rbac';
import { DuesWorkspaceClient } from '@/components/finance/dues-workspace-client';
import { isEmailEnabled } from '@/lib/email';

export const instant = false;

export default async function FinanceDuesPage() {
    await connection();
    await requirePayerAccess('finance.dues');

    const data = await getFinanceDuesWorkspaceData();
    const currentMonthLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    }).format(new Date());

    return (
        <DuesWorkspaceClient
            currentBalance={data.currentBalance}
            thisMonthIn={data.thisMonthIn}
            thisMonthOut={data.thisMonthOut}
            thisMonthTxCount={data.thisMonthTxCount}
            members={data.members}
            recentTransactions={data.recentTransactions}
            currentMonthLabel={currentMonthLabel}
            canEmailReceipts={isEmailEnabled()}
        />
    );
}
