'use client';

import { useState, useTransition } from 'react';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { updateUserAdminAction } from '@/lib/actions/user.actions';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type DivisionOption = { id: string; name: string };

export function EditUserDialog({
    user,
    divisions,
}: {
    user: {
        id: string;
        fullName: string;
        email: string;
        barcodeId: string;
        divisionId: string | null;
    };
    divisions: DivisionOption[];
}) {
    const [open, setOpen] = useState(false);
    const [fullName, setFullName] = useState(user.fullName);
    const [email, setEmail] = useState(user.email);
    const [divisionId, setDivisionId] = useState<string>(user.divisionId ?? '');
    const [isPending, startTransition] = useTransition();

    const divisionItems = [
        { value: '', label: 'Tanpa divisi' },
        ...divisions.map((d) => ({ value: d.id, label: d.name })),
    ];

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startTransition(async () => {
            const res = await updateUserAdminAction({
                userId: user.id,
                fullName,
                email,
                divisionId: divisionId || null,
            });

            if (res.success) {
                toast.success(res.message);
                setOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
                <Pencil className="size-3.5" />
                Edit
            </DialogTrigger>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Edit Pengguna: {user.fullName}</DialogTitle>
                    <DialogDescription>
                        Kode Anggota: <span className="font-mono font-medium">{user.barcodeId}</span>
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-3 py-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor={`edit-fn-${user.id}`}>Nama Lengkap</Label>
                        <Input
                            id={`edit-fn-${user.id}`}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor={`edit-email-${user.id}`}>Email</Label>
                        <Input
                            id={`edit-email-${user.id}`}
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="grid gap-1.5">
                        <Label>Divisi</Label>
                        <Select
                            value={divisionId}
                            onValueChange={(val) => setDivisionId(val as string)}
                            items={divisionItems}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Pilih divisi" />
                            </SelectTrigger>
                            <SelectContent>
                                {divisionItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <DialogFooter className="pt-2">
                        <Button type="submit" disabled={isPending}>
                            {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
