import { connection } from 'next/server';
import {
    getActiveSemester,
    getFinanceDashboardData,
    listBatches,
    listSemesters,
} from '@/lib/db/queries';
import { canSeePayers, getAllowedMenuKeysForUser, requireMenuAccess } from '@/lib/rbac';
import { wibDateKey } from '@/lib/wib';
import { SemesterBatchFilter } from '@/components/classes/semester-batch-filter';
import { FinanceDashboardClient } from '@/components/finance/finance-dashboard-client';
import { MemberCashView } from '@/components/finance/member-cash-view';

export const instant = false;

export default async function FinanceDashboardPage({
    searchParams,
}: {
    searchParams: Promise<{ semester?: string; batch?: string }>;
}) {
    await connection();
    const user = await requireMenuAccess('finance.dashboard');
    if (!canSeePayers(user)) return <MemberCashView user={user} />;

    const resolved = await searchParams;

    const [allowedMenus, data, activeSemester, semesters, batches] = await Promise.all([
        getAllowedMenuKeysForUser(user.id, user.roles),
        getFinanceDashboardData(),
        getActiveSemester(),
        listSemesters(),
        listBatches(),
    ]);

    const canManageFinance = allowedMenus.includes('finance.dues');
    const selectedSemesterId = resolved.semester ?? activeSemester?.id ?? 'ALL';
    const selectedBatchId = resolved.batch ?? 'ALL';
    const selectedSemesterObj = semesters.find((s) => s.id === selectedSemesterId);
    const selectedBatchObj = batches.find((b) => b.id === selectedBatchId);

    const filteredTransactions = data.transactions.filter((tx) => {
        if (selectedSemesterId !== 'ALL') {
            if (tx.semesterId) {
                if (tx.semesterId !== selectedSemesterId) return false;
            } else if (selectedSemesterObj) {
                const txDate = wibDateKey(tx.transactionDate);
                if (txDate < selectedSemesterObj.startDate || txDate > selectedSemesterObj.endDate) {
                    return false;
                }
            }
        }
        if (selectedBatchId !== 'ALL' && selectedBatchObj) {
            if (tx.memberBatchId !== selectedBatchId && tx.memberBatch !== selectedBatchObj.code) {
                return false;
            }
        }
        return true;
    });

    // Opsi 3A: Hitung Carry-Over Saldo Awal sebelum semester terpilih
    let carryOverBalance = 0;
    if (selectedSemesterId !== 'ALL' && selectedSemesterObj) {
        const priorTxs = data.transactions.filter((tx) => {
            const txDate = wibDateKey(tx.transactionDate);
            if (tx.semesterId && tx.semesterId === selectedSemesterId) return false;
            return txDate < selectedSemesterObj.startDate;
        });
        carryOverBalance =
            priorTxs.length > 0 ? priorTxs[priorTxs.length - 1].balanceAfter : 0;
    }

    const semesterIn = filteredTransactions
        .filter((t) => t.type === 'IN')
        .reduce((sum, t) => sum + t.amount, 0);
    const semesterOut = filteredTransactions
        .filter((t) => t.type === 'OUT')
        .reduce((sum, t) => sum + t.amount, 0);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/70 px-4 py-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                        <span className="text-muted-foreground">Periode Kas:</span>{' '}
                        <span className="font-semibold text-foreground">
                            {selectedSemesterObj ? selectedSemesterObj.name : 'Semua Semester'}
                        </span>
                    </div>
                    {selectedSemesterObj && (
                        <>
                            <div className="text-muted-foreground">
                                Saldo Awal (Carry-Over):{' '}
                                <span className="font-mono font-semibold text-foreground">
                                    Rp {carryOverBalance.toLocaleString('id-ID')}
                                </span>
                            </div>
                            <div className="text-muted-foreground">
                                Mutasi Periode:{' '}
                                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                    +Rp {semesterIn.toLocaleString('id-ID')}
                                </span>{' '}
                                /{' '}
                                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                                    -Rp {semesterOut.toLocaleString('id-ID')}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                <SemesterBatchFilter
                    semesters={semesters}
                    batches={batches}
                    selectedSemesterId={selectedSemesterId}
                    selectedBatchId={selectedBatchId}
                />
            </div>

            <FinanceDashboardClient
                currentBalance={data.currentBalance}
                duesPaidCount={data.duesPaidCount}
                duesBilledCount={data.duesBilledCount}
                transactions={filteredTransactions}
                canManageFinance={canManageFinance}
                referenceDateIso={new Date().toISOString()}
            />
        </div>
    );
}

