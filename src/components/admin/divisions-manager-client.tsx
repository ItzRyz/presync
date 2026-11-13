'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { BookOpen, Layers, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import {
    createDivisionAction,
    deleteDivisionAction,
    updateDivisionAction,
} from '@/lib/actions/admin-operations.actions';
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

export interface AdminDivisionItem {
    id: string;
    code: string;
    prefixCode: string;
    name: string;
    description: string | null;
    createdAt: Date;
    userCount: number;
    classCount: number;
}

export function DivisionsManagerClient({ divisions }: { divisions: AdminDivisionItem[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');

    // Create dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [newCode, setNewCode] = useState('');
    const [newPrefix, setNewPrefix] = useState('');
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');

    // Edit dialog
    const [editTarget, setEditTarget] = useState<AdminDivisionItem | null>(null);
    const [editPrefix, setEditPrefix] = useState('');
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');

    // Delete dialog
    const [deleteTarget, setDeleteTarget] = useState<AdminDivisionItem | null>(null);

    const filteredDivisions = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return divisions;
        return divisions.filter(
            (d) =>
                d.code.toLowerCase().includes(q) ||
                d.prefixCode.toLowerCase().includes(q) ||
                d.name.toLowerCase().includes(q) ||
                (d.description ?? '').toLowerCase().includes(q)
        );
    }, [divisions, search]);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const res = await createDivisionAction({
                code: newCode.trim().toUpperCase(),
                prefixCode: newPrefix.trim(),
                name: newName.trim(),
                description: newDesc.trim() || undefined,
            });
            if (res.success) {
                toast.success(res.message);
                setNewCode('');
                setNewPrefix('');
                setNewName('');
                setNewDesc('');
                setCreateOpen(false);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const openEdit = (div: AdminDivisionItem) => {
        setEditTarget(div);
        setEditPrefix(div.prefixCode);
        setEditName(div.name);
        setEditDesc(div.description ?? '');
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget) return;
        startTransition(async () => {
            const res = await updateDivisionAction({
                divisionId: editTarget.id,
                prefixCode: editPrefix.trim(),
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
            const res = await deleteDivisionAction(deleteTarget.id);
            if (res.success) {
                toast.success(res.message);
                setDeleteTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const totalUsers = divisions.reduce((acc, d) => acc + d.userCount, 0);
    const totalClasses = divisions.reduce((acc, d) => acc + d.classCount, 0);

    return (
        <div className="grid gap-6">
            {/* Header & CTA */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Master Divisi Study Club
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Kelola divisi pembelajaran beserta prefix barcode 2-digit untuk generasi ID anggota.
                    </p>
                </div>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogTrigger
                        render={
                            <Button className="gap-2 rounded-full">
                                <Plus className="size-4" />
                                Tambah Divisi
                            </Button>
                        }
                    />
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Tambah Divisi Baru</DialogTitle>
                            <DialogDescription>
                                Setiap divisi memiliki kode unik dan prefix barcode 2-digit (misal: `04`).
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleCreate} className="grid gap-4 py-2">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="div-code">Kode Divisi</Label>
                                    <Input
                                        id="div-code"
                                        placeholder="CONTOH: CYBER_SEC"
                                        value={newCode}
                                        onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                                        required
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="div-prefix">Prefix Barcode (2 Digit)</Label>
                                    <Input
                                        id="div-prefix"
                                        placeholder="04"
                                        maxLength={2}
                                        value={newPrefix}
                                        onChange={(e) => setNewPrefix(e.target.value.replace(/\D/g, ''))}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="div-name">Nama Divisi</Label>
                                <Input
                                    id="div-name"
                                    placeholder="Cyber Security"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="div-desc">Deskripsi (Opsional)</Label>
                                <Input
                                    id="div-desc"
                                    placeholder="Fokus kajian dan kurikulum divisi"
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
                                    {isPending ? 'Menyimpan...' : 'Simpan Divisi'}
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
                        <Layers className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{divisions.length}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Divisi Aktif</p>
                    </div>
                </Card>
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Users className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{totalUsers}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Anggota Tergabung di Divisi</p>
                    </div>
                </Card>
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                        <BookOpen className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{totalClasses}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Kelas Terjadwal</p>
                    </div>
                </Card>
            </div>

            {/* Search & Table */}
            <Card className="glass-card overflow-hidden p-0">
                <div className="flex flex-col gap-3 border-b border-border/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari kode, prefix, atau nama divisi..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                    <span className="text-xs text-muted-foreground">
                        Menampilkan {filteredDivisions.length} dari {divisions.length} divisi
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="border-border/50 hover:bg-transparent">
                                <TableHead>Kode</TableHead>
                                <TableHead>Prefix ID</TableHead>
                                <TableHead>Nama Divisi</TableHead>
                                <TableHead>Deskripsi</TableHead>
                                <TableHead>Anggota</TableHead>
                                <TableHead>Kelas</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredDivisions.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                                        Tidak ada divisi yang cocok dengan pencarian.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredDivisions.map((div) => {
                                    const hasLinks = div.userCount > 0 || div.classCount > 0;
                                    return (
                                        <TableRow key={div.id} className="border-border/40">
                                            <TableCell>
                                                <Badge variant="outline" className="font-mono text-xs">
                                                    {div.code}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="font-mono text-xs">
                                                    {div.prefixCode}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-medium text-foreground">{div.name}</TableCell>
                                            <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                                                {div.description || '—'}
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs text-foreground">
                                                    {div.userCount}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs text-foreground">
                                                    {div.classCount}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Edit Divisi"
                                                        onClick={() => openEdit(div)}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title={
                                                            hasLinks
                                                                ? 'Masih terhubung dengan anggota atau kelas'
                                                                : 'Hapus Divisi'
                                                        }
                                                        disabled={hasLinks}
                                                        className="text-destructive hover:text-destructive disabled:opacity-30"
                                                        onClick={() => setDeleteTarget(div)}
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
                        <DialogTitle>Edit Divisi ({editTarget?.code})</DialogTitle>
                        <DialogDescription>
                            Perbarui nama, prefix barcode 2-digit, atau deskripsi divisi.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdate} className="grid gap-4 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-div-prefix">Prefix Barcode (2 Digit)</Label>
                            <Input
                                id="edit-div-prefix"
                                maxLength={2}
                                value={editPrefix}
                                onChange={(e) => setEditPrefix(e.target.value.replace(/\D/g, ''))}
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-div-name">Nama Divisi</Label>
                            <Input
                                id="edit-div-name"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-div-desc">Deskripsi</Label>
                            <Input
                                id="edit-div-desc"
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
                        <DialogTitle>Hapus Divisi {deleteTarget?.name}?</DialogTitle>
                        <DialogDescription>
                            Divisi dengan kode &quot;{deleteTarget?.code}&quot; akan dihapus permanen.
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
                            {isPending ? 'Menghapus...' : 'Ya, Hapus Divisi'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

