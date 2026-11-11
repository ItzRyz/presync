'use client';

import Barcode from 'react-barcode';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type MemberCardProps = {
    fullName: string;
    email: string;
    barcodeId: string;
    divisionName: string | null;
    roles: string[];
};

/**
 * Kartu anggota digital. QR Code dan Barcode Code 128 sama-sama
 * meng-encode `barcodeId` (contoh: ISC2601009) agar bisa dipindai scanner.
 */
export function MemberCard({ fullName, email, barcodeId, divisionName, roles }: MemberCardProps) {
    return (
        <Card className="w-full max-w-md">
            <CardHeader>
                <CardTitle className="text-base">{fullName}</CardTitle>
                <CardDescription>{email}</CardDescription>
                <div className="flex flex-wrap gap-1 pt-1">
                    <Badge variant="secondary">{divisionName ?? 'Tanpa divisi'}</Badge>
                    {roles.map((role) => (
                        <Badge key={role} variant="outline">
                            {role}
                        </Badge>
                    ))}
                </div>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
                {/* Latar putih wajib agar kontras cukup untuk kamera, termasuk di dark mode. */}
                <div className="rounded-md bg-white p-3">
                    <QRCodeSVG value={barcodeId} size={168} level="M" marginSize={1} />
                </div>
                <div className="rounded-md bg-white px-2">
                    <Barcode value={barcodeId} format="CODE128" height={64} width={2} fontSize={14} margin={8} />
                </div>
                <p className="font-mono text-xs text-muted-foreground">ID Anggota: {barcodeId}</p>
            </CardContent>
        </Card>
    );
}
