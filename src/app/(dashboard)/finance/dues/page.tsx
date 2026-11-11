import { redirect } from 'next/navigation';
import { getGeneralLedgerSummary, listActiveMembers } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { CashTransactionForm } from '@/components/finance/cash-transaction-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const instant = false;

export default async function FinanceDuesPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN', 'TREASURER'])) redirect('/dashboard');

    const [members, summary] = await Promise.all([
        listActiveMembers(),
        getGeneralLedgerSummary(),
    ]);

    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="font-heading text-xl font-semibold tracking-tight">
                        Pendataan Uang Kas
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pencatatan iuran kas anggota (IN) dan pengeluaran operasional (OUT).
                    </p>
                </div>
                <Card className="min-w-52 border-primary/25 bg-accent/40">
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">
                            Saldo Kas Saat Ini
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="font-mono text-lg font-semibold text-primary">
                            Rp {summary.currentBalance.toLocaleString('id-ID')}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <CashTransactionForm
                members={members.map((m) => ({
                    id: m.id,
                    fullName: m.fullName,
                    barcodeId: m.barcodeId,
                    divisionName: m.division?.name ?? null,
                }))}
            />
        </div>
    );
}
