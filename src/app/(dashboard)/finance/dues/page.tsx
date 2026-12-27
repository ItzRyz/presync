import { connection } from 'next/server';
import { getFinanceDuesWorkspaceData, listSemesters } from '@/lib/db/queries';
import { requirePayerAccess } from '@/lib/rbac';
import { DuesWorkspaceClient } from '@/components/finance/dues-workspace-client';
import { isEmailEnabled } from '@/lib/email';

export const instant = false;

export default async function FinanceDuesPage() {
    await connection();
    await requirePayerAccess('finance.dues');

    const [data, semesters] = await Promise.all([getFinanceDuesWorkspaceData(), listSemesters()]);
    const currentMonthLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    }).format(new Date());

    return (
        <DuesWorkspaceClient
            // Nominal awal formulir mengikuti tarif, jadi formulir dimuat ulang saat tarif berubah.
            key={data.currentCharge}
            currentBalance={data.currentBalance}
            thisMonthIn={data.thisMonthIn}
            thisMonthOut={data.thisMonthOut}
            thisMonthTxCount={data.thisMonthTxCount}
            members={data.members}
            charges={data.charges}
            currentCharge={data.currentCharge}
            semesters={semesters
                .filter((s) => !s.isArchived)
                .map(({ id, name, startDate, endDate, isActive }) => ({ id, name, startDate, endDate, isActive }))}
            recentTransactions={data.recentTransactions}
            currentMonthLabel={currentMonthLabel}
            canEmailReceipts={isEmailEnabled()}
        />
    );
}
