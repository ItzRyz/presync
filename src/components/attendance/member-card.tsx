'use client';

import Barcode from 'react-barcode';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';

type MemberCardProps = {
    fullName: string;
    email: string;
    barcodeId: string;
    divisionName: string | null;
    roles: string[];
};

const DIVISION_ACCENT: Record<string, string> = {
    'Web Development': 'bg-chart-3/15 text-foreground border-chart-3/30',
    'UI/UX': 'bg-chart-2/15 text-foreground border-chart-2/30',
    'Machine Learning': 'bg-primary/15 text-foreground border-primary/30',
};

/**
 * Kartu kredensial anggota digital.
 * QR Code dan Barcode Code 128 sama-sama meng-encode `barcodeId` (contoh: ISC2601009).
 * Zona pemindaian optik dijaga tetap putih murni (#ffffff) agar kontras kamera optimal di Light & Dark Mode.
 */
export function MemberCard({
    fullName,
    email,
    barcodeId,
    divisionName,
    roles,
}: MemberCardProps) {
    const divisionTone =
        (divisionName && DIVISION_ACCENT[divisionName]) ||
        'bg-secondary text-secondary-foreground border-border';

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
                    <span
                        className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-medium ${divisionTone}`}
                    >
                        {divisionName ?? 'Tanpa Divisi'}
                    </span>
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
                    <QRCodeSVG
                        value={barcodeId}
                        size={168}
                        level="M"
                        marginSize={1}
                        bgColor="#ffffff"
                        fgColor="#111827"
                    />
                    <div className="w-full border-t border-neutral-200 pt-2 flex justify-center overflow-x-auto">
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
            </div>
        </section>
    );
}
