'use client';

import { useState, useTransition } from 'react';
import { Archive, ArchiveRestore, CalendarRange, CheckCircle2, Edit3, Plus } from 'lucide-react';
import { api, useMutate } from '@/lib/api-client';
import type { SemesterWithStats } from '@/lib/db/queries/semesters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function SemestersManagerClient({ semesters }: { semesters: SemesterWithStats[] }) {
    const mutate = useMutate();
    const [isPending, startTransition] = useTransition();
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
        null
    );

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<SemesterWithStats | null>(null);
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const openCreate = () => {
        setEditing(null);
        setCode('');
        setName('');
        setStartDate('');
        setEndDate('');
        setFeedback(null);
        setDialogOpen(true);
    };

    const openEdit = (sem: SemesterWithStats) => {
        setEditing(sem);
        setCode(sem.code);
        setName(sem.name);
        setStartDate(sem.startDate);
        setEndDate(sem.endDate);
        setFeedback(null);
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        startTransition(async () => {
            const res = editing
                ? await mutate(api.admin.semesters.$patch({ json: {
                      semesterId: editing.id,
                      code,
                      name,
                      startDate,
                      endDate,
                  } }))
                : await mutate(api.admin.semesters.$post({ json: { code, name, startDate, endDate } }));

            setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
            if (res.success) {
                setDialogOpen(false);
            }
        });
    };

    const handleActivate = (sem: SemesterWithStats) => {
        setFeedback(null);
        startTransition(async () => {
            const res = await mutate(api.admin.semesters[':id'].activate.$post({ param: { id: sem.id } }));
            setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
        });
    };

    const handleToggleArchive = (sem: SemesterWithStats) => {
        setFeedback(null);
        startTransition(async () => {
            const res = await mutate(api.admin.semesters[':id'].archive.$post({ param: { id: sem.id } }));
            setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
        });
    };

    const activeSemester = semesters.find((s) => s.isActive);

    return (
        <div className="space-y-6">
            <Card className="border-border/60">
                <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <CalendarRange className="h-4 w-4 text-primary" />
                            Master Semester &amp; Periode Aktif
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Kelola periode semester berjalan. Mengaktifkan semester baru otomatis mengarsipkan kelas aktif dari semester sebelumnya.
                        </CardDescription>
                    </div>
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Tambah Semester
                    </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                    {activeSemester && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs">
                            <div>
                                <span className="font-semibold text-primary">Semester Aktif Saat Ini:</span>{' '}
                                <span className="font-medium text-foreground">{activeSemester.name}</span>{' '}
                                <span className="font-mono text-muted-foreground">({activeSemester.code})</span>
                            </div>
                            <span className="font-mono text-[11px] text-muted-foreground">
                                {activeSemester.startDate} s/d {activeSemester.endDate}
                            </span>
                        </div>
                    )}

                    {feedback && (
                        <div
                            className={`rounded-lg border px-3 py-2 text-xs ${
                                feedback.type === 'success'
                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                    : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400'
                            }`}
                        >
                            {feedback.message}
                        </div>
                    )}

                    <div className="overflow-x-auto rounded-lg border border-border/60">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border/60 bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Kode</th>
                                    <th className="px-4 py-3 font-medium">Nama Periode</th>
                                    <th className="px-4 py-3 font-medium">Rentang Tanggal</th>
                                    <th className="px-4 py-3 font-medium">Statistik</th>
                                    <th className="px-4 py-3 font-medium">Status</th>
                                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {semesters.map((sem) => (
                                    <tr key={sem.id} className="hover:bg-muted/20">
                                        <td className="px-4 py-3 font-mono font-semibold">{sem.code}</td>
                                        <td className="px-4 py-3 font-medium text-foreground">{sem.name}</td>
                                        <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                                            {sem.startDate} → {sem.endDate}
                                        </td>
                                        <td className="px-4 py-3 text-[11px] text-muted-foreground">
                                            {sem.classCount} kelas · {sem.transactionCount} kas · {sem.linkedBatchCount} batch
                                        </td>
                                        <td className="px-4 py-3">
                                            {sem.isActive ? (
                                                <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                                    Aktif
                                                </Badge>
                                            ) : sem.isArchived ? (
                                                <Badge variant="secondary">Arsip</Badge>
                                            ) : (
                                                <Badge variant="outline">Nonaktif</Badge>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                {!sem.isActive && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 px-2 text-xs"
                                                        disabled={isPending}
                                                        onClick={() => handleActivate(sem)}
                                                    >
                                                        <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-500" />
                                                        Aktifkan
                                                    </Button>
                                                )}
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="h-7 px-2 text-xs"
                                                    disabled={isPending}
                                                    onClick={() => openEdit(sem)}
                                                >
                                                    <Edit3 className="h-3.5 w-3.5" />
                                                </Button>
                                                {!sem.isActive && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 px-2 text-xs"
                                                        disabled={isPending}
                                                        onClick={() => handleToggleArchive(sem)}
                                                        title={sem.isArchived ? 'Pulihkan' : 'Arsipkan'}
                                                    >
                                                        {sem.isArchived ? (
                                                            <ArchiveRestore className="h-3.5 w-3.5" />
                                                        ) : (
                                                            <Archive className="h-3.5 w-3.5" />
                                                        )}
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit Semester' : 'Tambah Semester Baru'}</DialogTitle>
                        <DialogDescription>
                            Tentukan kode, nama periode, dan rentang tanggal semester.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="sem-code">Kode Semester</Label>
                            <Input
                                id="sem-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="Contoh: 2026-2"
                                required
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="sem-name">Nama Periode</Label>
                            <Input
                                id="sem-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Contoh: Genap 2026/2027"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="sem-start">Tanggal Mulai</Label>
                                <Input
                                    id="sem-start"
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="sem-end">Tanggal Selesai</Label>
                                <Input
                                    id="sem-end"
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={isPending}>
                                {editing ? 'Simpan Perubahan' : 'Tambah Semester'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

