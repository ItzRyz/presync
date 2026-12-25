'use client';

import { useState, useTransition } from 'react';
import { UserPlus } from 'lucide-react';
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
type RoleOption = { id: string; code: string; name: string };
type BatchOption = { id: string; code: string; name: string };

export function CreateUserDialog({
    divisions,
    roles,
    batches,
}: {
    divisions: DivisionOption[];
    roles: RoleOption[];
    batches: BatchOption[];
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [link, setLink] = useState('');
    const [batch, setBatch] = useState(batches[0]?.code ?? '01');
    const [barcodeId, setBarcodeId] = useState('');
    const [divisionId, setDivisionId] = useState<string>('');
    const [selectedRoleCodes, setSelectedRoleCodes] = useState<string[]>(['MEMBER']);
    const [isPending, startTransition] = useTransition();

    const batchItems = batches.map((b) => ({
        value: b.code,
        label: b.code === b.name ? b.code : `${b.code} — ${b.name}`,
    }));

    const divisionItems = [
        { value: '', label: 'Tanpa divisi' },
        ...divisions.map((d) => ({ value: d.id, label: d.name })),
    ];

    function toggleRole(code: string) {
        setSelectedRoleCodes((prev) =>
            prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]
        );
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startTransition(async () => {
            const res = await mutate(api.admin.users.$post({ json: {
                fullName,
                email,
                batch,
                barcodeId: barcodeId.trim() || undefined,
                divisionId: divisionId || null,
                roleCodes: selectedRoleCodes,
            } }));

            if (res.success) {
                toast.success(res.message);
                setFullName('');
                setEmail('');
                setBatch('01');
                setBarcodeId('');
                setDivisionId('');
                setSelectedRoleCodes(['MEMBER']);
                setLink(('link' in res && res.link) || '');
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) setLink('');
            }}
        >
            <DialogTrigger render={<Button />}>
                <UserPlus className="size-4" />
                Tambah Pengguna
            </DialogTrigger>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{link ? 'Akun Dibuat' : 'Tambah Pengguna Baru'}</DialogTitle>
                    <DialogDescription>
                        {link
                            ? 'Anggota membuat password sendiri lewat link ini. Berlaku 7 hari, sekali pakai.'
                            : 'ID anggota dibuat otomatis. Anggota membuat password sendiri lewat link undangan.'}
                    </DialogDescription>
                </DialogHeader>
                {link ? (
                    <PasswordLink link={link} />
                ) : (
                    <form onSubmit={handleSubmit} className="grid gap-3 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="create-fullname">Nama Lengkap</Label>
                            <Input
                                id="create-fullname"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                                placeholder="Contoh: Budi Santoso"
                            />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="create-email">Email</Label>
                            <Input
                                id="create-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                placeholder="budi@example.com"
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
                                <Label htmlFor="create-barcode">ID ISC (Opsional)</Label>
                                <Input
                                    id="create-barcode"
                                    value={barcodeId}
                                    onChange={(e) => setBarcodeId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                                    maxLength={32}
                                    placeholder="Auto (ISC...)"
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

                        <div className="grid gap-1.5 pt-1">
                            <Label>Role Akses (Pilih Minimal 1)</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {roles.map((r) => {
                                    const checked = selectedRoleCodes.includes(r.code);
                                    return (
                                        <label
                                            key={r.code}
                                            className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-xs hover:bg-muted/40"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleRole(r.code)}
                                                className="size-3.5"
                                            />
                                            <span className="font-mono">{r.name}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="submit" disabled={isPending || selectedRoleCodes.length === 0}>
                                {isPending ? 'Menyimpan...' : 'Simpan Pengguna'}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
