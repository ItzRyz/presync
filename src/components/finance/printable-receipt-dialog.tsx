'use client';

import { useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

export interface PrintableTransaction {
    id: string;
    type: 'IN' | 'OUT';
    amount: number;
    category: string;
    transactionDate: Date | string;
    note?: string | null;
    member?: { fullName: string; barcodeId?: string | null } | null;
    recorder?: { fullName: string } | null;
}

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
});

export function PrintableReceiptDialog({
    transaction,
    triggerLabel = 'Kuitansi',
}: {
    transaction: PrintableTransaction;
    triggerLabel?: string;
}) {
    const [open, setOpen] = useState(false);

    const isIncome = transaction.type === 'IN';
    const txDate = new Date(transaction.transactionDate);
    const formattedDate = isNaN(txDate.getTime()) ? String(transaction.transactionDate) : dateFormatter.format(txDate);

    const handlePrint = () => {
        window.print();
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
                render={
                    <Button variant="ghost" size="xs" className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                        <ReceiptText className="size-3.5" aria-hidden="true" />
                        <span>{triggerLabel}</span>
                    </Button>
                }
            />
            <DialogContent className="max-w-md sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <ReceiptText className="size-4 text-primary" />
                        Bukti Tanda Terima Kas
                    </DialogTitle>
                    <DialogDescription>
                        Kuitansi digital resmi transaksi kas UKM Inter St multi Club (ISC).
                    </DialogDescription>
                </DialogHeader>

                {/* Printable receipt card */}
                <div id={`receipt-${transaction.id}`} className="receipt-print-area rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xs">
                    {/* Header */}
                    <div className="flex items-start justify-between border-b border-border pb-3">
                        <div>
                            <p className="font-heading text-sm font-bold tracking-tight text-primary">
                                INTER STUDI MULTI CLUB (ISC)
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                Sistem Manajemen Presensi & Buku Kas Terpadu
                            </p>
                        </div>
                        <div className="text-right">
                            <span
                                className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                                    isIncome ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive'
                                }`}
                            >
                                {isIncome ? 'KAS MASUK' : 'KAS KELUAR'}
                            </span>
                            <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                                REF: #{transaction.id.slice(0, 8).toUpperCase()}
                            </p>
                        </div>
                    </div>

                    {/* Amount Banner */}
                    <div className="my-4 rounded-lg bg-muted/50 p-3 text-center">
                        <span className="text-xs text-muted-foreground">Jumlah Pembayaran / Mutasi</span>
                        <p className={`font-mono text-2xl font-bold tracking-tight ${isIncome ? 'text-success' : 'text-destructive'}`}>
                            {isIncome ? '+' : '-'} Rp {transaction.amount.toLocaleString('id-ID')}
                        </p>
                    </div>

                    {/* Meta Fields */}
                    <dl className="grid grid-cols-2 gap-y-2 text-xs">
                        <div>
                            <dt className="text-muted-foreground">Waktu Transaksi</dt>
                            <dd className="font-medium text-foreground">{formattedDate}</dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">Kategori</dt>
                            <dd className="font-medium text-foreground">{transaction.category}</dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">{isIncome ? 'Pembayar (Anggota)' : 'Penerima'}</dt>
                            <dd className="font-medium text-foreground">
                                {transaction.member?.fullName ?? 'Non-Anggota / Umum'}
                                {transaction.member?.barcodeId && (
                                    <span className="block font-mono text-[10px] text-muted-foreground">
                                        ID: {transaction.member.barcodeId}
                                    </span>
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">Petugas Pencatat</dt>
                            <dd className="font-medium text-foreground">
                                {transaction.recorder?.fullName ?? 'Sistem ISC'}
                            </dd>
                        </div>
                        {transaction.note && (
                            <div className="col-span-2 rounded border border-border/50 bg-background/50 p-2 text-[11px]">
                                <dt className="font-semibold text-muted-foreground">Catatan:</dt>
                                <dd className="italic text-foreground">{transaction.note}</dd>
                            </div>
                        )}
                    </dl>

                    {/* Footer / Watermark */}
                    <div className="mt-5 flex items-center justify-between border-t border-dashed border-border pt-3 text-[10px] text-muted-foreground">
                        <span>Status: TERVERIFIKASI & TERCATAT</span>
                        <span className="font-mono">VALIDATED BY PRE-SYNC</span>
                    </div>
                </div>

                <DialogFooter className="flex-row justify-end gap-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                        Tutup
                    </Button>
                    <Button variant="default" size="sm" onClick={handlePrint} className="gap-1.5">
                        <Printer className="size-3.5" aria-hidden="true" />
                        Cetak Kuitansi
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
