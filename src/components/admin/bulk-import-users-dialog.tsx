'use client';

import { useRef, useState, useTransition } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import type { BulkImportResult } from '@/server/services/users';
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
import { Label } from '@/components/ui/label';

export function BulkImportUsersDialog() {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [result, setResult] = useState<BulkImportResult | null>(null);
    const [isPending, startTransition] = useTransition();
    const fileInputRef = useRef<HTMLInputElement>(null);

    function handleDownloadTemplate() {
        import('xlsx').then((XLSX) => {
            const templateData = [
                {
                    'ID ISC': 'ISC2601009',
                    'Nama Lengkap': 'Ahmad Fauzi',
                    'Email': 'ahmad.fauzi@example.com',
                    'Batch': '03',
                    'Divisi': 'WEB_DEV',
                    'Role': 'MEMBER',
                },
                {
                    'ID ISC': '',
                    'Nama Lengkap': 'Siti Nurhaliza',
                    'Email': 'siti.nur@example.com',
                    'Batch': '3.5',
                    'Divisi': 'UI_UX',
                    'Role': 'MEMBER, CLASS_MANAGER',
                },
                {
                    'ID ISC': 'ISC2603011',
                    'Nama Lengkap': 'Budi Wicaksono',
                    'Email': 'budi.wicak@example.com',
                    'Batch': '03-ICC',
                    'Divisi': 'ML',
                    'Role': 'MEMBER',
                },
            ];

            const ws = XLSX.utils.json_to_sheet(templateData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Template Anggota');
            XLSX.writeFile(wb, 'template_import_pengguna_isc.xlsx');
        });
    }

    function handleDownloadInvites(invites: BulkImportResult['invites']) {
        import('xlsx').then((XLSX) => {
            const sheet = XLSX.utils.json_to_sheet(
                invites.map((user) => ({
                    'Nama Lengkap': user.fullName,
                    Email: user.email,
                    'Link Undangan (berlaku 7 hari)': user.link,
                }))
            );
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, sheet, 'Undangan');
            XLSX.writeFile(workbook, 'undangan-anggota-isc.xlsx');
        });
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!file) {
            toast.error('Pilih file Excel terlebih dahulu.');
            return;
        }

        startTransition(async () => {
            const res = await mutate(api.admin.users.import.$post({ form: { file } }));
            const data = 'data' in res ? res.data : undefined;
            if (data) {
                setResult(data);
            }

            if (res.success) {
                toast.success(res.message);
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <Dialog open={open} onOpenChange={(val) => {
            setOpen(val);
            if (!val) {
                setFile(null);
                setResult(null);
            }
        }}>
            <DialogTrigger render={<Button variant="outline" />}>
                <FileSpreadsheet className="size-4" />
                Import Excel
            </DialogTrigger>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>Import Pengguna Massal via Excel</DialogTitle>
                    <DialogDescription>
                        Unggah file spreadsheet (.xlsx / .xls) dengan kolom ID ISC (opsional, otomatis jika kosong), Nama Lengkap, Email, Batch (contoh: 03, 3.5, 03-ICC), Divisi, dan Role. Setiap anggota membuat password sendiri lewat link undangan.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/40 p-3 text-xs">
                    <div>
                        <span className="font-semibold text-foreground">Butuh format kolom template?</span>
                        <p className="text-muted-foreground">Unduh file contoh berformat .xlsx yang sudah disesuaikan.</p>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadTemplate}
                        className="shrink-0 gap-1.5"
                    >
                        <Download className="size-3.5" />
                        Unduh Template
                    </Button>
                </div>

                <form onSubmit={handleSubmit} className="grid gap-4 py-2">
                    <div className="grid gap-2">
                        <Label htmlFor="excel-file-input">Pilih File Spreadsheet</Label>
                        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 p-6 text-center hover:bg-muted/20 transition-colors">
                            <Upload className="size-8 text-muted-foreground/60 mb-2" />
                            <input
                                ref={fileInputRef}
                                id="excel-file-input"
                                type="file"
                                accept=".xlsx, .xls"
                                onChange={(e) => {
                                    const selected = e.target.files?.[0] ?? null;
                                    setFile(selected);
                                    setResult(null);
                                }}
                                className="block w-full text-xs text-muted-foreground file:mr-4 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                            />
                            <p className="mt-2 text-[11px] text-muted-foreground">
                                Format didukung: Microsoft Excel (.xlsx, .xls)
                            </p>
                        </div>
                    </div>

                    {result && (
                        <div className="rounded-lg border border-border bg-card p-3 text-xs space-y-2 max-h-48 overflow-y-auto">
                            <div className="flex items-center gap-3 font-medium">
                                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="size-3.5" /> Berhasil: {result.successCount}
                                </span>
                                {result.failedCount > 0 && (
                                    <span className="flex items-center gap-1 text-destructive">
                                        <AlertCircle className="size-3.5" /> Gagal: {result.failedCount}
                                    </span>
                                )}
                            </div>
                            {result.invites.length > 0 && (
                                <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                                    <p className="text-muted-foreground">
                                        Undangan terkirim lewat email: {result.emailedCount} dari{' '}
                                        {result.invites.length}. Daftar link hanya bisa diunduh sekarang dan bersifat
                                        rahasia.
                                    </p>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="shrink-0"
                                        onClick={() => handleDownloadInvites(result.invites)}
                                    >
                                        <Download className="size-3.5" />
                                        Unduh Link
                                    </Button>
                                </div>
                            )}
                            {result.errors.length > 0 && (
                                <div className="space-y-1 pt-1 border-t border-border">
                                    <p className="font-semibold text-muted-foreground">Rincian Baris Gagal:</p>
                                    {result.errors.map((err, idx) => (
                                        <div key={idx} className="flex items-start justify-between text-muted-foreground gap-2">
                                            <span>Baris {err.row} ({err.email || 'Tanpa email'}):</span>
                                            <span className="text-destructive text-right">{err.reason}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={isPending}
                        >
                            Tutup
                        </Button>
                        <Button type="submit" disabled={isPending || !file}>
                            {isPending ? 'Mengimpor Pengguna...' : 'Mulai Import'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

