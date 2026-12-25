'use client';

import { useState, useTransition } from 'react';
import { KeyRound, Power } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UserStatusActions({
    userId,
    fullName,
    barcodeId,
    isActive,
    isSelf,
}: {
    userId: string;
    fullName: string;
    barcodeId: string;
    isActive: boolean;
    isSelf: boolean;
}) {
    const mutate = useMutate();
    const [resetOpen, setResetOpen] = useState(false);
    const [newPassword, setNewPassword] = useState('');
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

    function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startTransition(async () => {
            const res = await mutate(api.admin.users[':id'].password.$post({ param: { id: userId }, json: { newPassword } }));
            if (res.success) {
                toast.success(res.message);
                setNewPassword('');
                setResetOpen(false);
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

            <Dialog open={resetOpen} onOpenChange={setResetOpen}>
                <DialogTrigger render={<Button variant="outline" size="sm" />}>
                    <KeyRound className="size-3.5" />
                    Reset Password
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reset Password: {fullName}</DialogTitle>
                        <DialogDescription>
                            Kode Anggota: <span className="font-mono font-medium">{barcodeId}</span>. Gunakan fitur ini jika anggota lupa password atau lupa kode anggotanya.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleResetPassword} className="grid gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor={`new-pwd-${userId}`}>Password Baru</Label>
                            <Input
                                id={`new-pwd-${userId}`}
                                type="password"
                                minLength={6}
                                required
                                placeholder="Minimal 6 karakter"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                            />
                        </div>
                        <DialogFooter>
                            <Button type="submit" disabled={isPending || newPassword.length < 6}>
                                {isPending ? 'Memproses...' : 'Simpan Password Baru'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
