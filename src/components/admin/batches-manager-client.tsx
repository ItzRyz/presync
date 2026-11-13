'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Layers, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import {
    createBatchAction,
    deleteBatchAction,
    updateBatchAction,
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SemesterRecord } from '@/lib/db/queries/semesters';

export interface AdminBatchItem {
    id: string;
    code: string;
    name: string;
    batchType: 'REGULAR' | 'ICC';
    startDate: string | null;
    endDate: string | null;
    description: string | null;
    isActive: boolean;
    createdAt: Date;
    memberCount: number;
    linkedSemesters: { id: string; code: string; name: string }[];
}

const BATCH_TYPE_OPTIONS = [
    { value: 'REGULAR', label: 'Reguler (1,5 Semester)' },
    { value: 'ICC', label: 'ICC / x.5 (2 Bulan)' },
];

export function BatchesManagerClient({
    batches,
    semesters,
}: {
    batches: AdminBatchItem[];
    semesters: SemesterRecord[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');

    // Create dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [newCode, setNewCode] = useState('');
    const [newName, setNewName] = useState('');
    const [newType, setNewType] = useState<'REGULAR' | 'ICC'>('REGULAR');
    const [newStartDate, setNewStartDate] = useState('');
    const [newEndDate, setNewEndDate] = useState('');
    const [newSemesterIds, setNewSemesterIds] = useState<string[]>([]);
    const [newDesc, setNewDesc] = useState('');
    const [newActive, setNewActive] = useState(true);

    // Edit dialog
    const [editTarget, setEditTarget] = useState<AdminBatchItem | null>(null);
    const [editCode, setEditCode] = useState('');
    const [editName, setEditName] = useState('');
    const [editType, setEditType] = useState<'REGULAR' | 'ICC'>('REGULAR');
    const [editStartDate, setEditStartDate] = useState('');
    const [editEndDate, setEditEndDate] = useState('');
    const [editSemesterIds, setEditSemesterIds] = useState<string[]>([]);
    const [editDesc, setEditDesc] = useState('');
    const [editActive, setEditActive] = useState(true);

    // Delete dialog
    const [deleteTarget, setDeleteTarget] = useState<AdminBatchItem | null>(null);

    const filteredBatches = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return batches;
        return batches.filter(
            (b) =>
                b.code.toLowerCase().includes(q) ||
                b.name.toLowerCase().includes(q) ||
                (b.description ?? '').toLowerCase().includes(q)
        );
    }, [batches, search]);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const res = await createBatchAction({
                code: newCode.trim().toUpperCase(),
                name: newName.trim(),
                batchType: newType,
                startDate: newStartDate || null,
                endDate: newEndDate || null,
                semesterIds: newSemesterIds,
                description: newDesc.trim() || undefined,
                isActive: newActive,
            });
            if (res.success) {
                toast.success(res.message);
                setNewCode('');
                setNewName('');
                setNewType('REGULAR');
                setNewStartDate('');
                setNewEndDate('');
                setNewSemesterIds([]);
                setNewDesc('');
                setNewActive(true);
                setCreateOpen(false);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget) return;
        startTransition(async () => {
            const res = await updateBatchAction({
                batchId: editTarget.id,
                code: editCode.trim().toUpperCase(),
                name: editName.trim(),
                batchType: editType,
                startDate: editStartDate || null,
                endDate: editEndDate || null,
                semesterIds: editSemesterIds,
                description: editDesc.trim() || undefined,
                isActive: editActive,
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
            const res = await deleteBatchAction(deleteTarget.id);
            if (res.success) {
                toast.success(res.message);
                setDeleteTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const totalMembers = batches.reduce((acc, b) => acc + b.memberCount, 0);
    const activeBatches = batches.filter((b) => b.isActive).length;

    return (
        <div className="grid gap-6">
            {/* KPI Summary */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Layers className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {batches.length}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Batch Terdaftar</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Layers className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {activeBatches}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Batch Aktif</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Users className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {totalMembers}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Anggota Terkelompok</p>
                    </div>
                </Card>
            </div>

            {/* Toolbar */}
            <Card className="glass-card p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari kode atau nama batch..."
                            className="pl-9"
                        />
                    </div>

                    <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                        <DialogTrigger render={<Button />}>
                            <Plus className="size-4" />
                            Tambah Batch
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Tambah Master Batch</DialogTitle>
                                <DialogDescription>
                                    Buat kode batch baru (mendukung format seperti 03, 3.5, atau 03-ICC).
                                </DialogDescription>
                            </DialogHeader>
                            <form onSubmit={handleCreate} className="grid gap-3 py-2">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="batch-code">Kode Batch</Label>
                                    <Input
                                        id="batch-code"
                                        value={newCode}
                                        onChange={(e) =>
                                            setNewCode(
                                                e.target.value
                                                    .toUpperCase()
                                                    .replace(/[^A-Z0-9._-]/g, '')
                                            )
                                        }
                                        required
                                        maxLength={20}
                                        placeholder="Contoh: 03, 3.5, 03-ICC"
                                        className="font-mono"
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="batch-name">Nama Batch</Label>
                                    <Input
                                        id="batch-name"
                                        value={newName}
                                        onChange={(e) => setNewName(e.target.value)}
                                        required
                                        maxLength={100}
                                        placeholder="Contoh: Batch 03-ICC"
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>Tipe Durasi Batch</Label>
                                    <Select
                                        value={newType}
                                        items={BATCH_TYPE_OPTIONS}
                                        onValueChange={(v) => setNewType((v as 'REGULAR' | 'ICC') ?? 'REGULAR')}
                                    >
                                        <SelectTrigger className="h-9">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {BATCH_TYPE_OPTIONS.map((opt) => (
                                                <SelectItem key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="batch-start">Mulai (Opsional)</Label>
                                        <Input
                                            id="batch-start"
                                            type="date"
                                            value={newStartDate}
                                            onChange={(e) => setNewStartDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="batch-end">Selesai (Opsional)</Label>
                                        <Input
                                            id="batch-end"
                                            type="date"
                                            value={newEndDate}
                                            onChange={(e) => setNewEndDate(e.target.value)}
                                        />
                                    </div>
                                </div>
                                {semesters.length > 0 && (
                                    <div className="grid gap-1.5">
                                        <Label>Semester Terkait</Label>
                                        <div className="flex flex-wrap gap-2 rounded-lg border border-border/60 p-2">
                                            {semesters.map((sem) => {
                                                const checked = newSemesterIds.includes(sem.id);
                                                return (
                                                    <label key={sem.id} className="flex items-center gap-1.5 text-xs">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) => {
                                                                setNewSemesterIds((prev) =>
                                                                    e.target.checked
                                                                        ? [...prev, sem.id]
                                                                        : prev.filter((id) => id !== sem.id)
                                                                );
                                                            }}
                                                        />
                                                        <span>{sem.name}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                <div className="grid gap-1.5">
                                    <Label htmlFor="batch-desc">Deskripsi (Opsional)</Label>
                                    <Input
                                        id="batch-desc"
                                        value={newDesc}
                                        onChange={(e) => setNewDesc(e.target.value)}
                                        maxLength={500}
                                        placeholder="Keterangan periode atau program"
                                    />
                                </div>
                                <label className="flex items-center gap-2 text-xs text-foreground">
                                    <input
                                        type="checkbox"
                                        checked={newActive}
                                        onChange={(e) => setNewActive(e.target.checked)}
                                        className="rounded border-border"
                                    />
                                    <span>Status batch aktif</span>
                                </label>
                                <DialogFooter className="mt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setCreateOpen(false)}
                                    >
                                        Batal
                                    </Button>
                                    <Button type="submit" disabled={isPending}>
                                        {isPending ? 'Menyimpan...' : 'Simpan Batch'}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </Card>

            {/* Table */}
            <div className="overflow-hidden glass-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Kode Batch</TableHead>
                            <TableHead>Nama &amp; Tipe</TableHead>
                            <TableHead>Semester Terkait</TableHead>
                            <TableHead>Anggota</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredBatches.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={6}
                                    className="py-10 text-center text-xs text-muted-foreground"
                                >
                                    Tidak ada data batch yang ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredBatches.map((b) => (
                                <TableRow key={b.id}>
                                    <TableCell>
                                        <Badge variant="outline" className="font-mono text-xs">
                                            {b.code}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-foreground">{b.name}</span>
                                            <Badge variant="secondary" className="text-[10px]">
                                                {b.batchType === 'ICC' ? 'ICC · 2 Bulan' : 'Reguler · 1,5 Sem'}
                                            </Badge>
                                        </div>
                                        {b.description && (
                                            <span className="block text-xs text-muted-foreground">
                                                {b.description}
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            {b.linkedSemesters.length === 0 ? (
                                                <span className="text-[11px] text-muted-foreground">-</span>
                                            ) : (
                                                b.linkedSemesters.map((s) => (
                                                    <Badge key={s.id} variant="outline" className="text-[10px]">
                                                        {s.code}
                                                    </Badge>
                                                ))
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-mono text-xs">
                                        {b.memberCount} anggota
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={b.isActive ? 'default' : 'outline'}>
                                            {b.isActive ? 'Aktif' : 'Nonaktif'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    setEditTarget(b);
                                                    setEditCode(b.code);
                                                    setEditName(b.name);
                                                    setEditType(b.batchType);
                                                    setEditStartDate(b.startDate ?? '');
                                                    setEditEndDate(b.endDate ?? '');
                                                    setEditSemesterIds(b.linkedSemesters.map((s) => s.id));
                                                    setEditDesc(b.description ?? '');
                                                    setEditActive(b.isActive);
                                                }}
                                            >
                                                <Pencil className="size-3.5" />
                                                Edit
                                            </Button>
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                onClick={() => setDeleteTarget(b)}
                                                disabled={b.memberCount > 0}
                                            >
                                                <Trash2 className="size-3.5" />
                                                Hapus
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Edit Dialog */}
            <Dialog open={!!editTarget} onOpenChange={(v) => !v && setEditTarget(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Batch: {editTarget?.code}</DialogTitle>
                        <DialogDescription>
                            Perubahan kode batch akan otomatis memperbarui data pengguna terkait.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdate} className="grid gap-3 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-batch-code">Kode Batch</Label>
                            <Input
                                id="edit-batch-code"
                                value={editCode}
                                onChange={(e) =>
                                    setEditCode(
                                        e.target.value.toUpperCase().replace(/[^A-Z0-9._-]/g, '')
                                    )
                                }
                                required
                                maxLength={20}
                                className="font-mono"
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-batch-name">Nama Batch</Label>
                            <Input
                                id="edit-batch-name"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                required
                                maxLength={100}
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label>Tipe Durasi Batch</Label>
                            <Select
                                value={editType}
                                items={BATCH_TYPE_OPTIONS}
                                onValueChange={(v) => setEditType((v as 'REGULAR' | 'ICC') ?? 'REGULAR')}
                            >
                                <SelectTrigger className="h-9">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {BATCH_TYPE_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="edit-batch-start">Mulai (Opsional)</Label>
                                <Input
                                    id="edit-batch-start"
                                    type="date"
                                    value={editStartDate}
                                    onChange={(e) => setEditStartDate(e.target.value)}
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="edit-batch-end">Selesai (Opsional)</Label>
                                <Input
                                    id="edit-batch-end"
                                    type="date"
                                    value={editEndDate}
                                    onChange={(e) => setEditEndDate(e.target.value)}
                                />
                            </div>
                        </div>
                        {semesters.length > 0 && (
                            <div className="grid gap-1.5">
                                <Label>Semester Terkait</Label>
                                <div className="flex flex-wrap gap-2 rounded-lg border border-border/60 p-2">
                                    {semesters.map((sem) => {
                                        const checked = editSemesterIds.includes(sem.id);
                                        return (
                                            <label key={sem.id} className="flex items-center gap-1.5 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        setEditSemesterIds((prev) =>
                                                            e.target.checked
                                                                ? [...prev, sem.id]
                                                                : prev.filter((id) => id !== sem.id)
                                                        );
                                                    }}
                                                />
                                                <span>{sem.name}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-batch-desc">Deskripsi</Label>
                            <Input
                                id="edit-batch-desc"
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                                maxLength={500}
                            />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-foreground">
                            <input
                                type="checkbox"
                                checked={editActive}
                                onChange={(e) => setEditActive(e.target.checked)}
                                className="rounded border-border"
                            />
                            <span>Status batch aktif</span>
                        </label>
                        <DialogFooter className="mt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditTarget(null)}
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

            {/* Delete Dialog */}
            <Dialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Hapus Batch {deleteTarget?.code}?</DialogTitle>
                        <DialogDescription>
                            Tindakan ini akan menghapus batch {deleteTarget?.name} secara permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeleteTarget(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={isPending}
                            onClick={handleDelete}
                        >
                            {isPending ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

