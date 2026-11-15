'use client';

import { useState } from 'react';
import { QrCode } from 'lucide-react';
import { MemberCard } from '@/components/attendance/member-card';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

type ExportUserCodeDialogProps = {
    user: {
        fullName: string;
        email: string;
        barcodeId: string;
        batch: string;
        divisionName: string | null;
        roles: string[];
    };
};

export function ExportUserCodeDialog({ user }: ExportUserCodeDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs"
                        title="Lihat & Export QR / Barcode"
                    />
                }
            >
                <QrCode className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Kode</span>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Export QR Code &amp; Barcode</DialogTitle>
                    <DialogDescription>
                        Unduh kartu anggota, QR Code, atau Barcode 128 milik {user.fullName} ({user.barcodeId}).
                    </DialogDescription>
                </DialogHeader>
                <div className="flex justify-center">
                    <MemberCard
                        fullName={user.fullName}
                        email={user.email}
                        barcodeId={user.barcodeId}
                        batch={user.batch}
                        divisionName={user.divisionName}
                        roles={user.roles}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
