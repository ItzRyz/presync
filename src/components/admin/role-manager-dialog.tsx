'use client';

import { useState, useTransition } from 'react';
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react';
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

export type RoleItem = {
    id: string;
    code: string;
    name: string;
    description: string | null;
};

const SYSTEM_ROLE_CODES = new Set(['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER']);

export function RoleManagerDialog({
    roles,
}: {
    roles: RoleItem[];
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleItem | null>(null);

    // Form states
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [isPending, startTransition] = useTransition();

    function handleCreate(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startTransition(async () => {
            const res = await mutate(api.admin.roles.$post({ json: {
                code: code.trim().toUpperCase(),
                name: name.trim(),
                description: description.trim() || undefined,
            } }));

            if (res.success) {
                toast.success(res.message);
                setCode('');
                setName('');
                setDescription('');
                setCreateOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!editingRole) return;
        startTransition(async () => {
            const res = await mutate(api.admin.roles.$patch({ json: {
                roleId: editingRole.id,
                name: name.trim(),
                description: description.trim() || undefined,
            } }));

            if (res.success) {
                toast.success(res.message);
                setEditingRole(null);
            } else {
                toast.error(res.message);
            }
        });
    }

    function handleDelete(role: RoleItem) {
        if (!confirm(`Apakah Anda yakin ingin menghapus role "${role.name}" (${role.code})?`)) {
            return;
        }

        startTransition(async () => {
            const res = await mutate(api.admin.roles[':id'].$delete({ param: { id: role.id } }));
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger render={<Button variant="outline" />}>
                    <Shield className="size-4" />
                    Kelola Roles
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <div className="flex items-center justify-between pr-6">
                            <div>
                                <DialogTitle>Master Roles & Hak Akses (RBAC)</DialogTitle>
                                <DialogDescription>
                                    Daftar role sistem dan custom roles yang tersedia di Presync ISC.
                                </DialogDescription>
                            </div>
                            <Button size="sm" onClick={() => {
                                setCode('');
                                setName('');
                                setDescription('');
                                setCreateOpen(true);
                            }}>
                                <Plus className="size-3.5" />
                                Tambah Role
                            </Button>
                        </div>
                    </DialogHeader>

                    <div className="grid gap-2.5 py-2 max-h-[60vh] overflow-y-auto pr-1">
                        {roles.map((r) => {
                            const isSystem = SYSTEM_ROLE_CODES.has(r.code);
                            return (
                                <div
                                    key={r.id}
                                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card/60 p-3 text-sm shadow-2xs"
                                >
                                    <div className="grid gap-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-heading font-semibold text-foreground">
                                                {r.name}
                                            </span>
                                            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                                                {r.code}
                                            </span>
                                            {isSystem && (
                                                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                                                    Sistem
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2">
                                            {r.description || 'Tidak ada deskripsi.'}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setEditingRole(r);
                                                setName(r.name);
                                                setDescription(r.description ?? '');
                                            }}
                                        >
                                            <Pencil className="size-3.5" />
                                            Edit
                                        </Button>
                                        {!isSystem && (
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                disabled={isPending}
                                                onClick={() => handleDelete(r)}
                                            >
                                                <Trash2 className="size-3.5" />
                                                Hapus
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Dialog Create Role */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Buat Role Baru</DialogTitle>
                        <DialogDescription>
                            Kode role berupa huruf kapital tanpa spasi (misal: MENTOR, EVENT_COORDINATOR).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreate} className="grid gap-3 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="create-role-code">Kode Role (Kapital)</Label>
                            <Input
                                id="create-role-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value.toUpperCase())}
                                placeholder="Contoh: MENTOR"
                                required
                                className="font-mono uppercase"
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="create-role-name">Nama Role</Label>
                            <Input
                                id="create-role-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Contoh: Mentor Pembimbing"
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="create-role-desc">Deskripsi (Opsional)</Label>
                            <Input
                                id="create-role-desc"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Tugas & wewenang role..."
                            />
                        </div>
                        <DialogFooter className="pt-2">
                            <Button type="submit" disabled={isPending}>
                                {isPending ? 'Menyimpan...' : 'Simpan Role'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Edit Role */}
            <Dialog open={Boolean(editingRole)} onOpenChange={(val) => !val && setEditingRole(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Role: {editingRole?.code}</DialogTitle>
                        <DialogDescription>
                            Kode role tidak dapat diubah agar tidak merusak relasi izin sistem.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdate} className="grid gap-3 py-2">
                        <div className="grid gap-1.5">
                            <Label>Kode Role</Label>
                            <Input value={editingRole?.code ?? ''} disabled className="font-mono bg-muted/50" />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-role-name">Nama Role</Label>
                            <Input
                                id="edit-role-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-role-desc">Deskripsi</Label>
                            <Input
                                id="edit-role-desc"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                        </div>
                        <DialogFooter className="pt-2">
                            <Button type="submit" disabled={isPending}>
                                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
