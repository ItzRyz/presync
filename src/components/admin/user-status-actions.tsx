'use client';

import { useState, useTransition } from 'react';
import { KeyRound, Power } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { PasswordLink } from '@/components/admin/password-link';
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

export function UserStatusActions({
    userId,
    fullName,
    barcodeId,
    isActive,
    isSelf,
    hasPassword,
}: {
    userId: string;
    fullName: string;
    barcodeId: string;
    isActive: boolean;
    isSelf: boolean;
    hasPassword: boolean;
}) {
    const mutate = useMutate();
    const [resetOpen, setResetOpen] = useState(false);
    const [link, setLink] = useState('');
    const [isPending, startTransition] = useTransition();

    function handleToggleActive() {
        startTransition(async () => {
            const res = await mutate(api.admin.users[':id'].active.$patch({ param: { id: userId }, json: { isActive: !isActive } }));
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.message);
            }
        });
    }

    function handleCreateLink() {
        startTransition(async () => {
            const res = await mutate(
                api.admin.users[':id']['password-link'].$post({ param: { id: userId } })
            );
            if (res.success) {
                toast.success(res.message);
                setLink(('link' in res && res.link) || '');
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <div className="inline-flex items-center gap-1.5">
            <Button
                variant={isActive ? 'outline' : 'secondary'}
                size="sm"
                onClick={handleToggleActive}
                disabled={isPending || (isSelf && isActive)}
                title={
                    isSelf && isActive
                        ? 'Tidak dapat menonaktifkan akun sendiri'
                        : isActive
                          ? 'Nonaktifkan pengguna'
                          : 'Aktifkan pengguna'
                }
            >
                <Power className="size-3.5" />
                {isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </Button>

            <Dialog
                open={resetOpen}
                onOpenChange={(next) => {
                    setResetOpen(next);
                    if (!next) setLink('');
                }}
            >
                <DialogTrigger render={<Button variant="outline" size="sm" disabled={!isActive} />}>
                    <KeyRound className="size-3.5" />
                    {hasPassword ? 'Reset Password' : 'Kirim Ulang Undangan'}
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {hasPassword ? 'Reset Password' : 'Undangan'}: {fullName}
                        </DialogTitle>
                        <DialogDescription>
                            {hasPassword
                                ? 'Buat link agar anggota mengganti password sendiri. Berlaku 1 jam, sekali pakai. Password lama tetap berlaku sampai diganti.'
                                : 'Anggota ini belum membuat password. Link baru berlaku 7 hari, dan link sebelumnya hangus.'}{' '}
                            ID anggota: <span className="font-mono font-medium">{barcodeId}</span>.
                        </DialogDescription>
                    </DialogHeader>
                    {link ? (
                        <PasswordLink link={link} />
                    ) : (
                        <DialogFooter>
                            <Button type="button" onClick={handleCreateLink} disabled={isPending}>
                                {isPending ? 'Memproses...' : 'Buat Link'}
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
