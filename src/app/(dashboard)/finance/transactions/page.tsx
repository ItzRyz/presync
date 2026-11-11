import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listCashTransactions } from '@/lib/db/queries';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
});

export default async function FinanceTransactionsPage({
    searchParams,
}: {
    searchParams: Promise<{ type?: string }>;
}) {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const { type } = await searchParams;
    const filterType = type === 'IN' || type === 'OUT' ? type : undefined;
    const transactions = await listCashTransactions(filterType);

    return (
        <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="font-heading text-xl font-semibold tracking-tight">
                        Log Transaksi Uang Kas
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Riwayat mutasi keluar-masuk kas yang bersifat tetap (immutable).
                    </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    <Button
                        variant={!filterType ? 'default' : 'outline'}
                        size="sm"
                        render={<Link href="/finance/transactions" />}
                    >
                        Semua
                    </Button>
                    <Button
                        variant={filterType === 'IN' ? 'default' : 'outline'}
                        size="sm"
                        render={<Link href="/finance/transactions?type=IN" />}
                    >
                        Kas Masuk (IN)
                    </Button>
                    <Button
                        variant={filterType === 'OUT' ? 'default' : 'outline'}
                        size="sm"
                        render={<Link href="/finance/transactions?type=OUT" />}
                    >
                        Kas Keluar (OUT)
                    </Button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Waktu</TableHead>
                            <TableHead>Tipe</TableHead>
                            <TableHead>Kategori</TableHead>
                            <TableHead>Anggota / Keterangan</TableHead>
                            <TableHead>Pencatat</TableHead>
                            <TableHead className="text-right">Nominal</TableHead>
                            <TableHead className="text-right">Saldo Akhir</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {transactions.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={7}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    Belum ada transaksi kas pada kategori ini. Bendahara dapat mencatat pemasukan atau pengeluaran di menu Input Uang Kas.
                                </TableCell>
                            </TableRow>
                        ) : (
                            transactions.map((tx) => (
                                <TableRow key={tx.id}>
                                    <TableCell className="font-mono text-xs">
                                        {dateTimeFormatter.format(tx.transactionDate)}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={tx.type === 'IN' ? 'default' : 'destructive'}>
                                            {tx.type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="font-medium">{tx.category}</TableCell>
                                    <TableCell>
                                        {tx.member && (
                                            <span className="block text-xs font-medium">
                                                {tx.member.fullName} ({tx.member.barcodeId})
                                            </span>
                                        )}
                                        <span className="text-xs text-muted-foreground">
                                            {tx.description}
                                        </span>
                                    </TableCell>
                                    <TableCell>{tx.recorder.fullName}</TableCell>
                                    <TableCell
                                        className={`text-right font-mono font-medium ${
                                            tx.type === 'IN' ? 'text-success' : 'text-destructive'
                                        }`}
                                    >
                                        {tx.type === 'IN' ? '+' : '-'}Rp{' '}
                                        {tx.amount.toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell className="text-right font-mono font-medium">
                                        Rp {tx.balanceAfter.toLocaleString('id-ID')}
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
