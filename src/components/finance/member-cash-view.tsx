import { getMemberCashSummary, loadDuesStatuses } from '@/lib/db/queries';
import { duesMonthLabel, monthName } from '@/lib/dues';
import type { AuthUserWithRoles } from '@/lib/rbac';
import { PrintableReceiptDialog } from '@/components/finance/printable-receipt-dialog';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' });
const rupiah = (value: number) => `${value < 0 ? '-' : ''}Rp ${Math.abs(value).toLocaleString('id-ID')}`;

/** Halaman kas untuk anggota dan pengelola kelas: tanpa nama pembayar dan rincian pemasukan. */
export async function MemberCashView({ user }: { user: AuthUserWithRoles }) {
    const [{ currentBalance, totalIn, totalOut, months, expenses, ownPayments }, duesStatuses] =
        await Promise.all([getMemberCashSummary(user.id), loadDuesStatuses(user.id)]);
    const dues = duesStatuses.get(user.id);
    // Bulan mendatang hanya ditampilkan jika sudah dibayar di muka.
    const duesMonths = dues?.months.filter((m) => m.month <= dues.currentMonth || m.paid > 0) ?? [];

    return (
        <div className="grid gap-6">
            <div>
                <h1 className="font-heading text-xl font-semibold tracking-tight">Kas ISC</h1>
                <p className="text-sm text-muted-foreground">
                    Saldo, penggunaan kas, dan pembayaran Anda. Nama pembayar lain hanya terlihat oleh bendahara dan admin.
                </p>
            </div>

            <dl className="grid gap-4 sm:grid-cols-3">
                {[
                    { label: 'Saldo saat ini', value: rupiah(currentBalance) },
                    { label: 'Total masuk', value: rupiah(totalIn) },
                    { label: 'Total keluar', value: rupiah(totalOut) },
                ].map((item) => (
                    <Card key={item.label} className="gap-1 p-4">
                        <dt className="text-xs text-muted-foreground">{item.label}</dt>
                        <dd className="font-mono text-lg font-semibold">{item.value}</dd>
                    </Card>
                ))}
            </dl>

            {duesMonths.length > 0 && (
                <section className="grid gap-2.5">
                    <h2 className="font-heading text-base font-semibold">Iuran saya</h2>
                    <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">
                        {[...duesMonths].reverse().map((m) => (
                            <li key={m.month} className="flex justify-between gap-3 py-3 text-sm">
                                <span className="font-medium">{monthName(m.month)}</span>
                                <span className={m.paid < m.amount ? 'text-destructive' : 'text-muted-foreground'}>
                                    {duesMonthLabel(m)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className="grid gap-2.5">
                <h2 className="font-heading text-base font-semibold">Pembayaran saya</h2>
                {ownPayments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Belum ada pembayaran atas nama Anda.</p>
                ) : (
                    <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">
                        {ownPayments.map((tx) => (
                            <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">{tx.description}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {dateFormatter.format(tx.transactionDate)} · {tx.category}
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <span className="font-mono text-sm font-medium">{rupiah(tx.amount)}</span>
                                    <PrintableReceiptDialog
                                        transaction={{
                                            id: tx.id,
                                            type: 'IN',
                                            amount: tx.amount,
                                            category: tx.category,
                                            transactionDate: tx.transactionDate,
                                            note: tx.description,
                                            member: { fullName: user.fullName, barcodeId: user.barcodeId },
                                            recorder: tx.recorder,
                                        }}
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="grid gap-2.5">
                <h2 className="font-heading text-base font-semibold">Pengeluaran</h2>
                {expenses.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Belum ada pengeluaran kas.</p>
                ) : (
                    <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">
                        {expenses.map((tx) => (
                            <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">{tx.description}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {dateFormatter.format(tx.transactionDate)} · {tx.category}
                                    </p>
                                </div>
                                <span className="shrink-0 font-mono text-sm font-medium">{rupiah(tx.amount)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="grid gap-2.5">
                <h2 className="font-heading text-base font-semibold">Rekap per bulan</h2>
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-muted/40">
                                <TableHead>Bulan</TableHead>
                                <TableHead className="text-right">Masuk</TableHead>
                                <TableHead className="text-right">Keluar</TableHead>
                                <TableHead className="text-right">Saldo akhir</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {months.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                                        Belum ada transaksi kas.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                months.map((m) => (
                                    <TableRow key={m.monthKey}>
                                        <TableCell>{monthName(m.monthKey)}</TableCell>
                                        <TableCell className="text-right font-mono">{rupiah(m.totalIn)}</TableCell>
                                        <TableCell className="text-right font-mono">{rupiah(m.totalOut)}</TableCell>
                                        <TableCell className="text-right font-mono">
                                            {rupiah(m.closingBalance)}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </section>
        </div>
    );
}
