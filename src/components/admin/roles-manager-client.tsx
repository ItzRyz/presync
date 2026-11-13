'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Lock, Pencil, Plus, Search, Shield, Trash2, Users } from 'lucide-react';
import { createRoleAction, deleteRoleAction, updateRoleAction } from '@/lib/actions/user.actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface AdminRoleItem {
    id: string;
    code: string;
    name: string;
    description: string | null;
    userCount: number;
}

const SYSTEM_ROLE_CODES = new Set(['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER']);

export function RolesManagerClient({ roles }: { roles: AdminRoleItem[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');

    // Create dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [newCode, setNewCode] = useState('');
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');

    // Edit dialog
    const [editTarget, setEditTarget] = useState<AdminRoleItem | null>(null);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');

    // Delete dialog
    const [deleteTarget, setDeleteTarget] = useState<AdminRoleItem | null>(null);

    const filteredRoles = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return roles;
        return roles.filter(
            (r) =>
                r.code.toLowerCase().includes(q) ||
                r.name.toLowerCase().includes(q) ||
                (r.description ?? '').toLowerCase().includes(q)
        );
    }, [roles, search]);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const res = await createRoleAction({
                code: newCode.trim().toUpperCase(),
                name: newName.trim(),
                description: newDesc.trim() || undefined,
            });
            if (res.success) {
                toast.success(res.message);
                setNewCode('');
                setNewName('');
                setNewDesc('');
                setCreateOpen(false);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const openEdit = (role: AdminRoleItem) => {
        setEditTarget(role);
        setEditName(role.name);
        setEditDesc(role.description ?? '');
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget) return;
        startTransition(async () => {
            const res = await updateRoleAction({
                roleId: editTarget.id,
                name: editName.trim(),
                description: editDesc.trim() || undefined,
            });
            if (res.success) {
                toast.success(res.message);
                setEditTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        startTransition(async () => {
            const res = await deleteRoleAction(deleteTarget.id);
            if (res.success) {
                toast.success(res.message);
                setDeleteTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const totalAssignments = roles.reduce((acc, r) => acc + r.userCount, 0);

    return (
        <div className="grid gap-6">
            {/* Header & CTA */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Master Roles & Hak Akses
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Kelola peran sistem dan peran kustom untuk kontrol akses berbasis multi-role (RBAC).
                    </p>
                </div>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogTrigger
                        render={
                            <Button className="gap-2 rounded-full">
                                <Plus className="size-4" />
                                Tambah Role Baru
                            </Button>
                        }
                    />
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Buat Master Role Baru</DialogTitle>
                            <DialogDescription>
                                Gunakan kode huruf kapital dan garis bawah, misalnya `MENTOR` atau `EVENT_LEAD`.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleCreate} className="grid gap-4 py-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="role-code">Kode Role</Label>
                                <Input
                                    id="role-code"
                                    placeholder="CONTOH: MENTOR"
                                    value={newCode}
                                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                                    required
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="role-name">Nama Tampilan</Label>
                                <Input
                                    id="role-name"
                                    placeholder="Mentor Divisi"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="role-desc">Deskripsi (Opsional)</Label>
                                <Input
                                    id="role-desc"
                                    placeholder="Hak akses atau tanggung jawab peran ini"
                                    value={newDesc}
                                    onChange={(e) => setNewDesc(e.target.value)}
                                />
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setCreateOpen(false)}
                                    disabled={isPending}
                                >
                                    Batal
                                </Button>
                                <Button type="submit" disabled={isPending}>
                                    {isPending ? 'Menyimpan...' : 'Simpan Role'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            {/* Summary KPI */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Shield className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{roles.length}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Master Roles</p>
                    </div>
                </Card>
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Lock className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {roles.filter((r) => SYSTEM_ROLE_CODES.has(r.code)).length}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Role Inti Sistem (Terkunci)</p>
                    </div>
                </Card>
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Users className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{totalAssignments}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Assignment ke Pengguna</p>
                    </div>
                </Card>
            </div>

            {/* Search & Table */}
            <Card className="glass-card overflow-hidden p-0">
                <div className="flex flex-col gap-3 border-b border-border/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari kode atau nama role..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                    <span className="text-xs text-muted-foreground">
                        Menampilkan {filteredRoles.length} dari {roles.length} roles
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="border-border/50 hover:bg-transparent">
                                <TableHead>Kode Role</TableHead>
                                <TableHead>Nama Role</TableHead>
                                <TableHead>Deskripsi</TableHead>
                                <TableHead>Pengguna</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredRoles.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                                        Tidak ada role yang cocok dengan pencarian.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredRoles.map((role) => {
                                    const isSystem = SYSTEM_ROLE_CODES.has(role.code);
                                    return (
                                        <TableRow key={role.id} className="border-border/40">
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="font-mono text-xs">
                                                        {role.code}
                                                    </Badge>
                                                    {isSystem && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="gap-1 text-[10px] text-amber-700 dark:text-amber-300"
                                                        >
                                                            <Lock className="size-2.5" />
                                                            Sistem
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-medium text-foreground">{role.name}</TableCell>
                                            <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                                                {role.description || '—'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="font-mono text-xs">
                                                    {role.userCount} user
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Edit Role"
                                                        onClick={() => openEdit(role)}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title={
                                                            isSystem
                                                                ? 'Role inti sistem tidak dapat dihapus'
                                                                : 'Hapus Role'
                                                        }
                                                        disabled={isSystem}
                                                        className="text-destructive hover:text-destructive disabled:opacity-30"
                                                        onClick={() => setDeleteTarget(role)}
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* Edit Dialog */}
            <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Role ({editTarget?.code})</DialogTitle>
                        <DialogDescription>
                            Perbarui nama tampilan dan deskripsi role. Kode role bersifat permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdate} className="grid gap-4 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-role-name">Nama Role</Label>
                            <Input
                                id="edit-role-name"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-role-desc">Deskripsi</Label>
                            <Input
                                id="edit-role-desc"
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditTarget(null)}
                                disabled={isPending}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={isPending}>
                                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirm Dialog */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Hapus Role {deleteTarget?.code}?</DialogTitle>
                        <DialogDescription>
                            Role &quot;{deleteTarget?.name}&quot; akan dihapus permanen. Role yang masih dipakai
                            pengguna tidak dapat dihapus sebelum dilepas terlebih dahulu.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteTarget(null)}
                            disabled={isPending}
                        >
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                            {isPending ? 'Menghapus...' : 'Ya, Hapus Role'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

