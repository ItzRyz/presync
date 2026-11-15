'use client';

import { useRef, useState } from 'react';
import Barcode from 'react-barcode';
import { Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import {
    exportSingleMemberCode,
    type ExportContentMode,
    type ExportFileFormat,
} from '@/lib/export/member-code-export';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type MemberCardProps = {
    fullName: string;
    email: string;
    barcodeId: string;
    batch?: string;
    divisionName: string | null;
    roles: string[];
};

const DIVISION_ACCENT: Record<string, string> = {
    'Web Development': 'bg-chart-3/15 text-foreground border-chart-3/30',
    'UI/UX': 'bg-chart-2/15 text-foreground border-chart-2/30',
    'Machine Learning': 'bg-primary/15 text-foreground border-primary/30',
};

const EXPORT_CONTENT_ITEMS: { value: ExportContentMode; label: string }[] = [
    { value: 'card', label: 'Kartu Gabungan' },
    { value: 'qr', label: 'QR Code saja' },
    { value: 'barcode', label: 'Barcode 128 saja' },
];

/**
 * Kartu kredensial anggota digital.
 * QR Code dan Barcode Code 128 sama-sama meng-encode `barcodeId` (contoh: ISC2601009).
 * Zona pemindaian optik dijaga tetap putih murni (#ffffff) agar kontras kamera optimal di Light & Dark Mode.
 */
export function MemberCard({
    fullName,
    email,
    barcodeId,
    batch = '01',
    divisionName,
    roles,
}: MemberCardProps) {
    const qrWrapperRef = useRef<HTMLDivElement>(null);
    const barcodeWrapperRef = useRef<HTMLDivElement>(null);
    const [contentMode, setContentMode] = useState<ExportContentMode>('card');
    const [exportingFormat, setExportingFormat] = useState<ExportFileFormat | null>(null);

    const divisionTone =
        (divisionName && DIVISION_ACCENT[divisionName]) ||
        'bg-secondary text-secondary-foreground border-border';

    async function handleDownload(format: ExportFileFormat) {
        const qrSvg = qrWrapperRef.current?.querySelector('svg');
        const barcodeSvg = barcodeWrapperRef.current?.querySelector('svg');
        if (!qrSvg || !barcodeSvg) {
            toast.error('QR Code atau Barcode belum siap diunduh.');
            return;
        }

        setExportingFormat(format);
        try {
            const filename = await exportSingleMemberCode(
                qrSvg,
                barcodeSvg,
                {
                    fullName,
                    barcodeId,
                    divisionName,
                    batch,
                },
                contentMode,
                format
            );
            toast.success(`Berhasil mengunduh ${filename}`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Gagal mengunduh file.');
        } finally {
            setExportingFormat(null);
        }
    }

    return (
        <section
            aria-label={`Kartu anggota ${fullName}`}
            className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-xs"
        >
            {/* Header Kredensial */}
            <div className="border-b border-border bg-muted/50 px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="font-heading text-base font-semibold text-foreground">
                            {fullName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{email}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${divisionTone}`}
                        >
                            {divisionName ?? 'Tanpa Divisi'}
                        </span>
                        <Badge variant="outline" className="font-mono text-[11px]">
                            Batch {batch}
                        </Badge>
                    </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <div>
                        <span className="block text-[11px] text-muted-foreground">
                            Nomor Kredensial Anggota
                        </span>
                        <span className="font-mono text-sm font-semibold tracking-wider text-primary">
                            {barcodeId}
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                        {roles.map((role) => (
                            <Badge key={role} variant="outline" className="font-mono text-[10px]">
                                {role}
                            </Badge>
                        ))}
                    </div>
                </div>
            </div>

            {/* Zona Optik Pemindaian (Putih Murni untuk Kamera Scanner) */}
            <div className="flex flex-col items-center gap-4 p-5">
                <div className="flex w-full flex-col items-center gap-3 rounded-lg border border-border/80 bg-white p-4 text-neutral-900 shadow-2xs">
                    <div ref={qrWrapperRef}>
                        <QRCodeSVG
                            value={barcodeId}
                            size={168}
                            level="M"
                            marginSize={1}
                            bgColor="#ffffff"
                            fgColor="#111827"
                        />
                    </div>
                    <div
                        ref={barcodeWrapperRef}
                        className="flex w-full justify-center overflow-x-auto border-t border-neutral-200 pt-2"
                    >
                        <Barcode
                            value={barcodeId}
                            format="CODE128"
                            height={56}
                            width={1.9}
                            fontSize={13}
                            margin={4}
                            background="#ffffff"
                            lineColor="#111827"
                        />
                    </div>
                </div>
                <p className="text-center text-xs text-muted-foreground">
                    Arahkan QR Code atau Barcode Code 128 di atas ke kamera pengelola kelas.
                </p>

                {/* Kontrol Export PNG & SVG */}
                <div className="grid w-full gap-2 border-t border-border/70 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-foreground">Unduh Kode</span>
                        <Select
                            value={contentMode}
                            onValueChange={(val) => {
                                if (val) setContentMode(val as ExportContentMode);
                            }}
                            items={EXPORT_CONTENT_ITEMS}
                        >
                            <SelectTrigger aria-label="Pilih konten export" className="h-8 w-44 text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {EXPORT_CONTENT_ITEMS.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            type="button"
                            variant="default"
                            size="sm"
                            disabled={exportingFormat !== null}
                            onClick={() => handleDownload('png')}
                            className="gap-1.5"
                        >
                            <Download className="size-3.5" aria-hidden="true" />
                            {exportingFormat === 'png' ? 'Memproses...' : 'Download PNG'}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={exportingFormat !== null}
                            onClick={() => handleDownload('svg')}
                            className="gap-1.5"
                        >
                            <Download className="size-3.5" aria-hidden="true" />
                            {exportingFormat === 'svg' ? 'Memproses...' : 'Download SVG'}
                        </Button>
                    </div>
                </div>
            </div>
        </section>
    );
}
