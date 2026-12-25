'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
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

export function DeleteUserDialog({
    userId,
    fullName,
    barcodeId,
    isSelf,
}: {
    userId: string;
    fullName: string;
    barcodeId: string;
    isSelf: boolean;
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    function handleDelete() {
        startTransition(async () => {
            const res = await mutate(api.admin.users[':id'].$delete({ param: { id: userId } }));
            if (res.success) {
                toast.success(res.message);
                setOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    if (isSelf) return null;

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button variant="destructive" size="sm" />}>
                <Trash2 className="size-3.5" />
                Hapus
            </DialogTrigger>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Hapus Pengguna: {fullName}</DialogTitle>
                    <DialogDescription>
                        Apakah Anda yakin ingin menghapus akun <span className="font-semibold text-foreground">{fullName}</span> ({barcodeId})? Tindakan ini akan menghapus data dan akses login secara permanen.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-0">
                    <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                        Batal
                    </Button>
                    <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                        {isPending ? 'Menghapus...' : 'Ya, Hapus Pengguna'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
