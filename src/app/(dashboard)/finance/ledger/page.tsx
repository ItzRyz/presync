import { redirect } from 'next/navigation';
import { getGeneralLedgerSummary } from '@/lib/db/queries';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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

    return (
        <div className="grid gap-6">
            <div>
                <h1 className="text-lg font-semibold">Buku Besar Uang Kas (General Ledger)</h1>
                <p className="text-sm text-muted-foreground">
                    Rekapitulasi keuangan kas menyeluruh dengan pelacakan saldo berjalan (running balance).
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">Total Pemasukan (IN)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-lg font-semibold">Rp {totalIn.toLocaleString('id-ID')}</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">Total Pengeluaran (OUT)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-lg font-semibold">Rp {totalOut.toLocaleString('id-ID')}</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-1">
                        <CardTitle className="text-xs text-muted-foreground">Saldo Akhir Saat Ini</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-lg font-semibold">Rp {currentBalance.toLocaleString('id-ID')}</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-2">
                <h2 className="text-sm font-semibold">Rekapitulasi Bulanan</h2>
                <Table>
                    <TableHeader>
                        <TableRow>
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
                                <TableCell colSpan={6} className="text-center text-muted-foreground">
                                    Belum ada data rekapitulasi bulanan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            monthlyRecap.map((m) => (
                                <TableRow key={m.monthKey}>
                                    <TableCell className="font-medium">{m.monthKey}</TableCell>
                                    <TableCell className="text-right">{m.txCount}</TableCell>
                                    <TableCell className="text-right font-mono">
                                        Rp {m.totalIn.toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                        Rp {m.totalOut.toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                        {m.netChange >= 0 ? '+' : '-'}Rp{' '}
                                        {Math.abs(m.netChange).toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono font-medium">
                                        Rp {m.closingBalance.toLocaleString('id-ID')}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="grid gap-2">
                <h2 className="text-sm font-semibold">Rincian Mutasi Saldo Berjalan</h2>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Waktu</TableHead>
                            <TableHead>Tipe</TableHead>
                            <TableHead>Keterangan</TableHead>
                            <TableHead className="text-right">Saldo Sebelum</TableHead>
                            <TableHead className="text-right">Mutasi</TableHead>
                            <TableHead className="text-right">Saldo Sesudah</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {recentEntries.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center text-muted-foreground">
                                    Belum ada mutasi buku besar.
                                </TableCell>
                            </TableRow>
                        ) : (
                            recentEntries.map((entry) => (
                                <TableRow key={entry.id}>
                                    <TableCell>{dateTimeFormatter.format(entry.transactionDate)}</TableCell>
                                    <TableCell>
                                        <Badge variant={entry.type === 'IN' ? 'default' : 'destructive'}>
                                            {entry.type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <span className="font-medium">{entry.category}</span> — {entry.description}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                        Rp {entry.balanceBefore.toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                        {entry.type === 'IN' ? '+' : '-'}Rp{' '}
                                        {entry.amount.toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono font-medium">
                                        Rp {entry.balanceAfter.toLocaleString('id-ID')}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
