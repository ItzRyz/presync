import { redirect } from 'next/navigation';
import { getGeneralLedgerSummary } from '@/lib/db/queries';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ExportCsvButton } from '@/components/ui/export-csv-button';
import { PrintableReceiptDialog } from '@/components/finance/printable-receipt-dialog';

export const instant = false;

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
});

export default async function FinanceLedgerPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const { totalIn, totalOut, currentBalance, monthlyRecap, recentEntries } =
        await getGeneralLedgerSummary();

    const monthlyCsvHeaders = ['Periode', 'Jumlah Transaksi', 'Total Masuk (Rp)', 'Total Keluar (Rp)', 'Selisih Bersih (Rp)', 'Saldo Penutup (Rp)'];
    const monthlyCsvRows = monthlyRecap.map((m) => [
        m.monthKey,
        m.txCount,
        m.totalIn,
        m.totalOut,
        m.netChange,
        m.closingBalance,
    ]);

    const ledgerCsvHeaders = ['Waktu', 'Tipe', 'Kategori', 'Keterangan', 'Anggota/Pihak', 'Saldo Sebelum (Rp)', 'Mutasi (Rp)', 'Saldo Sesudah (Rp)'];
    const ledgerCsvRows = recentEntries.map((e) => [
        new Date(e.transactionDate).toISOString(),
        e.type,
        e.category,
        e.description || '-',
        e.member?.fullName || '-',
        e.balanceBefore,
        e.type === 'IN' ? e.amount : -e.amount,
        e.balanceAfter,
    ]);

    return (
        <div className="grid gap-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="font-heading text-xl font-semibold tracking-tight">
                        Buku Besar Uang Kas (General Ledger)
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Rekapitulasi keuangan kas menyeluruh dengan pelacakan saldo berjalan (running balance).
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <ExportCsvButton
                        filename={`buku-besar-isc-${new Date().toISOString().slice(0, 10)}`}
                        headers={ledgerCsvHeaders}
                        rows={ledgerCsvRows}
                        label="Ekspor Mutasi CSV"
                    />
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">
                            Total Pemasukan (IN)
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="font-mono text-lg font-semibold text-success">
                            +Rp {totalIn.toLocaleString('id-ID')}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">
                            Total Pengeluaran (OUT)
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="font-mono text-lg font-semibold text-destructive">
                            -Rp {totalOut.toLocaleString('id-ID')}
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-primary/25 bg-accent/40">
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">
                            Saldo Akhir Saat Ini
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="font-mono text-lg font-semibold text-primary">
                            Rp {currentBalance.toLocaleString('id-ID')}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-2.5">
                <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold">Rekapitulasi Bulanan</h2>
                    <ExportCsvButton
                        filename={`rekap-bulanan-isc-${new Date().toISOString().slice(0, 10)}`}
                        headers={monthlyCsvHeaders}
                        rows={monthlyCsvRows}
                        label="Ekspor Bulanan"
                        size="xs"
                    />
                </div>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/40">
                                <TableHead>Periode (YYYY-MM)</TableHead>
                                <TableHead className="text-right">Jumlah Transaksi</TableHead>
                                <TableHead className="text-right">Total Masuk</TableHead>
                                <TableHead className="text-right">Total Keluar</TableHead>
                                <TableHead className="text-right">Selisih Bersih</TableHead>
                                <TableHead className="text-right">Saldo Penutup</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {monthlyRecap.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={6}
                                        className="py-8 text-center text-muted-foreground"
                                    >
                                        Belum ada data rekapitulasi bulanan. Catat transaksi kas pertama untuk memulai buku besar.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                monthlyRecap.map((m) => (
                                    <TableRow key={m.monthKey}>
                                        <TableCell className="font-mono font-medium">
                                            {m.monthKey}
                                        </TableCell>
                                        <TableCell className="text-right font-mono">
                                            {m.txCount}
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-success">
                                            +Rp {m.totalIn.toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-destructive">
                                            -Rp {m.totalOut.toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell
                                            className={`text-right font-mono font-medium ${
                                                m.netChange >= 0
                                                    ? 'text-success'
                                                    : 'text-destructive'
                                            }`}
                                        >
                                            {m.netChange >= 0 ? '+' : '-'}Rp{' '}
                                            {Math.abs(m.netChange).toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell className="text-right font-mono font-semibold">
                                            Rp {m.closingBalance.toLocaleString('id-ID')}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <div className="grid gap-2.5">
                <h2 className="font-heading text-base font-semibold">
                    Rincian Mutasi Saldo Berjalan
                </h2>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/40">
                                <TableHead>Waktu</TableHead>
                                <TableHead>Tipe</TableHead>
                                <TableHead>Keterangan</TableHead>
                                <TableHead className="text-right">Saldo Sebelum</TableHead>
                                <TableHead className="text-right">Mutasi</TableHead>
                                <TableHead className="text-right">Saldo Sesudah</TableHead>
                                <TableHead className="text-center">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {recentEntries.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={7}
                                        className="py-8 text-center text-muted-foreground"
                                    >
                                        Belum ada mutasi buku besar yang tercatat.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                recentEntries.map((entry) => (
                                    <TableRow key={entry.id}>
                                        <TableCell className="font-mono text-xs">
                                            {dateTimeFormatter.format(entry.transactionDate)}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    entry.type === 'IN' ? 'default' : 'destructive'
                                                }
                                            >
                                                {entry.type}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <span className="font-medium">{entry.category}:</span>{' '}
                                            <span className="text-muted-foreground">
                                                {entry.description || (entry.type === 'IN' ? 'Kas Masuk' : 'Kas Keluar')}
                                            </span>
                                            {entry.member && (
                                                <span className="block text-[11px] text-muted-foreground">
                                                    Pihak: {entry.member.fullName}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-muted-foreground">
                                            Rp {entry.balanceBefore.toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell
                                            className={`text-right font-mono font-medium ${
                                                entry.type === 'IN'
                                                    ? 'text-success'
                                                    : 'text-destructive'
                                            }`}
                                        >
                                            {entry.type === 'IN' ? '+' : '-'}Rp{' '}
                                            {entry.amount.toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell className="text-right font-mono font-semibold">
                                            Rp {entry.balanceAfter.toLocaleString('id-ID')}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <PrintableReceiptDialog
                                                transaction={{
                                                    id: entry.id,
                                                    type: entry.type,
                                                    amount: entry.amount,
                                                    category: entry.category,
                                                    transactionDate: entry.transactionDate,
                                                    note: entry.description,
                                                    member: entry.member,
                                                    recorder: entry.recorder,
                                                }}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    );
}
