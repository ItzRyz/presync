'use client';

import { useState, useTransition } from 'react';
import { Pencil } from 'lucide-react';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type DivisionOption = { id: string; name: string };
type BatchOption = { id: string; code: string; name: string };

export function EditUserDialog({
    user,
    divisions,
    batches,
}: {
    user: {
        id: string;
        fullName: string;
        email: string;
        barcodeId: string;
        batch: string;
        divisionId: string | null;
    };
    divisions: DivisionOption[];
    batches: BatchOption[];
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [fullName, setFullName] = useState(user.fullName);
    const [email, setEmail] = useState(user.email);
    const [batch, setBatch] = useState(user.batch);
    const [barcodeId, setBarcodeId] = useState(user.barcodeId);
    const [divisionId, setDivisionId] = useState<string>(user.divisionId ?? '');
    const [isPending, startTransition] = useTransition();

    const batchItems = [
        ...(batches.some((b) => b.code === user.batch)
            ? []
            : [{ value: user.batch, label: user.batch }]),
        ...batches.map((b) => ({
            value: b.code,
            label: b.code === b.name ? b.code : `${b.code} — ${b.name}`,
        })),
    ];

    const divisionItems = [
        { value: '', label: 'Tanpa divisi' },
        ...divisions.map((d) => ({ value: d.id, label: d.name })),
    ];

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startTransition(async () => {
            const res = await mutate(api.admin.users.$patch({ json: {
                userId: user.id,
                fullName,
                email,
                batch,
                barcodeId,
                divisionId: divisionId || null,
            } }));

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

                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label>Batch</Label>
                            <Select
                                value={batch}
                                onValueChange={(val) => setBatch(val as string)}
                                items={batchItems}
                            >
                                <SelectTrigger className="w-full font-mono">
                                    <SelectValue placeholder="Pilih batch" />
                                </SelectTrigger>
                                <SelectContent>
                                    {batchItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor={`edit-barcode-${user.id}`}>ID ISC</Label>
                            <Input
                                id={`edit-barcode-${user.id}`}
                                value={barcodeId}
                                onChange={(e) => setBarcodeId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                                required
                                maxLength={32}
                                className="font-mono"
                            />
                        </div>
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
