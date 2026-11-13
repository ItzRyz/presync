'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
    BookOpen,
    CalendarCheck,
    ChevronLeft,
    ChevronRight,
    Clock,
    Search,
    Trash2,
    Wallet,
} from 'lucide-react';
import {
    deleteAttendanceAdminAction,
    deleteCashTransactionAdminAction,
    deleteClassAdminAction,
    deleteSessionAdminAction,
    updateAttendanceStatusAdminAction,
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
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface AdminClassRow {
    id: string;
    name: string;
    description: string | null;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    isActive: boolean;
    divisionId: string;
    divisionName: string | null;
    sessionCount: number;
}

export interface AdminSessionRow {
    id: string;
    topic: string;
    sessionDate: string;
    isOpen: boolean;
    classId: string;
    className: string | null;
    divisionName: string | null;
    attendanceCount: number;
}

export interface AdminAttendanceRow {
    id: string;
    status: 'PRESENT' | 'LATE' | 'EXCUSED';
    scanMethod: string;
    scannedAt: Date;
    userName: string | null;
    userBarcodeId: string | null;
    sessionTopic: string | null;
    sessionDate: string | null;
    className: string | null;
}

export interface AdminCashRow {
    id: string;
    type: 'IN' | 'OUT';
    category: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    description: string;
    transactionDate: Date;
    memberName: string | null;
}

interface OperationsClientProps {
    classes: AdminClassRow[];
    sessions: AdminSessionRow[];
    attendances: AdminAttendanceRow[];
    cashTransactions: AdminCashRow[];
}

type ConfirmDeleteState =
    | { kind: 'class'; id: string; label: string }
    | { kind: 'session'; id: string; label: string }
    | { kind: 'attendance'; id: string; label: string }
    | { kind: 'cash'; id: string; label: string }
    | null;

const PAGE_SIZE = 10;

const formatRupiah = (amount: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount);

const formatDateShort = (value: Date | string) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(d);
};

export function OperationsClient({
    classes,
    sessions,
    attendances,
    cashTransactions,
}: OperationsClientProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [activeTab, setActiveTab] = useState<'classes' | 'attendances' | 'cash'>('classes');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);

    const handleTabChange = (val: string) => {
        setActiveTab(val as 'classes' | 'attendances' | 'cash');
        setSearch('');
        setPage(1);
    };

    const filteredClasses = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return classes;
        return classes.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                (c.divisionName ?? '').toLowerCase().includes(q) ||
                c.dayOfWeek.toLowerCase().includes(q)
        );
    }, [classes, search]);

    const filteredSessions = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return sessions;
        return sessions.filter(
            (s) =>
                s.topic.toLowerCase().includes(q) ||
                (s.className ?? '').toLowerCase().includes(q) ||
                (s.divisionName ?? '').toLowerCase().includes(q)
        );
    }, [sessions, search]);

    const filteredAttendances = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return attendances;
        return attendances.filter(
            (a) =>
                (a.userName ?? '').toLowerCase().includes(q) ||
                (a.userBarcodeId ?? '').toLowerCase().includes(q) ||
                (a.className ?? '').toLowerCase().includes(q) ||
                (a.sessionTopic ?? '').toLowerCase().includes(q) ||
                a.status.toLowerCase().includes(q)
        );
    }, [attendances, search]);

    const filteredCash = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return cashTransactions;
        return cashTransactions.filter(
            (t) =>
                t.description.toLowerCase().includes(q) ||
                t.category.toLowerCase().includes(q) ||
                (t.memberName ?? '').toLowerCase().includes(q) ||
                t.type.toLowerCase().includes(q)
        );
    }, [cashTransactions, search]);

    const paginatedAttendances = useMemo(() => {
        const start = (page - 1) * PAGE_SIZE;
        return filteredAttendances.slice(start, start + PAGE_SIZE);
    }, [filteredAttendances, page]);

    const paginatedCash = useMemo(() => {
        const start = (page - 1) * PAGE_SIZE;
        return filteredCash.slice(start, start + PAGE_SIZE);
    }, [filteredCash, page]);

    const totalAttendancePages = Math.max(1, Math.ceil(filteredAttendances.length / PAGE_SIZE));
    const totalCashPages = Math.max(1, Math.ceil(filteredCash.length / PAGE_SIZE));

    const handleStatusChange = (attendanceId: string, status: 'PRESENT' | 'LATE' | 'EXCUSED') => {
        startTransition(async () => {
            const res = await updateAttendanceStatusAdminAction({ attendanceId, status });
            if (res.success) {
                toast.success(res.message);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const executeDelete = () => {
        if (!confirmDelete) return;
        startTransition(async () => {
            let res: { success: boolean; message: string };
            switch (confirmDelete.kind) {
                case 'class':
                    res = await deleteClassAdminAction(confirmDelete.id);
                    break;
                case 'session':
                    res = await deleteSessionAdminAction(confirmDelete.id);
                    break;
                case 'attendance':
                    res = await deleteAttendanceAdminAction(confirmDelete.id);
                    break;
                case 'cash':
                    res = await deleteCashTransactionAdminAction(confirmDelete.id);
                    break;
            }
            if (res.success) {
                toast.success(res.message);
                setConfirmDelete(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    return (
        <div className="grid gap-6">
            <div>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                    Operasional Kelas, Presensi &amp; Kas
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    Kontrol penuh administrator untuk koreksi data kelas, sesi pertemuan, status presensi, dan transaksi kas.
                </p>
            </div>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="grid gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <TabsList className="w-fit">
                        <TabsTrigger value="classes" className="gap-1.5">
                            <BookOpen className="size-3.5" />
                            Kelas &amp; Sesi
                        </TabsTrigger>
                        <TabsTrigger value="attendances" className="gap-1.5">
                            <CalendarCheck className="size-3.5" />
                            Koreksi Presensi
                        </TabsTrigger>
                        <TabsTrigger value="cash" className="gap-1.5">
                            <Wallet className="size-3.5" />
                            Koreksi Kas
                        </TabsTrigger>
                    </TabsList>

                    <div className="relative w-full sm:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari data di tab ini..."
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            className="pl-9"
                        />
                    </div>
                </div>

                {/* TAB 1: KELAS & SESI */}
                <TabsContent value="classes" className="grid gap-6">
                    <Card className="glass-card overflow-hidden p-0">
                        <div className="flex items-center justify-between border-b border-border/50 px-5 py-3.5">
                            <div className="flex items-center gap-2">
                                <BookOpen className="size-4 text-primary" />
                                <h2 className="font-heading text-sm font-semibold text-foreground">
                                    Daftar Kelas ({filteredClasses.length})
                                </h2>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-border/50 hover:bg-transparent">
                                        <TableHead>Nama Kelas</TableHead>
                                        <TableHead>Divisi</TableHead>
                                        <TableHead>Jadwal</TableHead>
                                        <TableHead>Sesi</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredClasses.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-20 text-center text-xs text-muted-foreground">
                                                Tidak ada kelas ditemukan.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredClasses.map((cls) => (
                                            <TableRow key={cls.id} className="border-border/40">
                                                <TableCell className="font-medium text-foreground">{cls.name}</TableCell>
                                                <TableCell className="text-xs text-muted-foreground">
                                                    {cls.divisionName || '—'}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {cls.dayOfWeek}, {cls.startTime.slice(0, 5)}–{cls.endTime.slice(0, 5)}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="font-mono text-xs">
                                                        {cls.sessionCount} sesi
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={cls.isActive ? 'default' : 'outline'} className="text-[10px]">
                                                        {cls.isActive ? 'Aktif' : 'Nonaktif'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:text-destructive"
                                                        title="Hapus Kelas"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                kind: 'class',
                                                                id: cls.id,
                                                                label: cls.name,
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </Card>

                    <Card className="glass-card overflow-hidden p-0">
                        <div className="flex items-center justify-between border-b border-border/50 px-5 py-3.5">
                            <div className="flex items-center gap-2">
                                <Clock className="size-4 text-primary" />
                                <h2 className="font-heading text-sm font-semibold text-foreground">
                                    Sesi Pertemuan Terbaru ({filteredSessions.length})
                                </h2>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-border/50 hover:bg-transparent">
                                        <TableHead>Topik Sesi</TableHead>
                                        <TableHead>Kelas &amp; Divisi</TableHead>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead>Presensi</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredSessions.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-20 text-center text-xs text-muted-foreground">
                                                Tidak ada sesi ditemukan.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredSessions.map((sess) => (
                                            <TableRow key={sess.id} className="border-border/40">
                                                <TableCell className="font-medium text-foreground">{sess.topic}</TableCell>
                                                <TableCell className="text-xs text-muted-foreground">
                                                    {sess.className || '—'} · {sess.divisionName || '—'}
                                                </TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {formatDateShort(sess.sessionDate)}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="font-mono text-xs">
                                                        {sess.attendanceCount} hadir
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={sess.isOpen ? 'default' : 'outline'} className="text-[10px]">
                                                        {sess.isOpen ? 'Dibuka' : 'Ditutup'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:text-destructive"
                                                        title="Hapus Sesi"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                kind: 'session',
                                                                id: sess.id,
                                                                label: sess.topic,
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </Card>
                </TabsContent>

                {/* TAB 2: KOREKSI PRESENSI */}
                <TabsContent value="attendances">
                    <Card className="glass-card overflow-hidden p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-border/50 hover:bg-transparent">
                                        <TableHead>Anggota</TableHead>
                                        <TableHead>Kelas &amp; Sesi</TableHead>
                                        <TableHead>Metode</TableHead>
                                        <TableHead>Status Presensi</TableHead>
                                        <TableHead className="text-right">Hapus</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedAttendances.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center text-xs text-muted-foreground">
                                                Tidak ada catatan presensi ditemukan.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        paginatedAttendances.map((att) => (
                                            <TableRow key={att.id} className="border-border/40">
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-foreground">
                                                            {att.userName || 'Pengguna Dihapus'}
                                                        </span>
                                                        <span className="font-mono text-[11px] text-muted-foreground">
                                                            {att.userBarcodeId || '—'}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-medium text-foreground">
                                                            {att.className || '—'}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            {att.sessionTopic || '—'} ({att.sessionDate ? formatDateShort(att.sessionDate) : '—'})
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="font-mono text-[10px]">
                                                        {att.scanMethod}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Select
                                                        value={att.status}
                                                        onValueChange={(val) =>
                                                            handleStatusChange(
                                                                att.id,
                                                                val as 'PRESENT' | 'LATE' | 'EXCUSED'
                                                            )
                                                        }
                                                        disabled={isPending}
                                                    >
                                                        <SelectTrigger className="h-8 w-32 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="PRESENT">PRESENT</SelectItem>
                                                            <SelectItem value="LATE">LATE</SelectItem>
                                                            <SelectItem value="EXCUSED">EXCUSED</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:text-destructive"
                                                        title="Hapus Presensi"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                kind: 'attendance',
                                                                id: att.id,
                                                                label: `${att.userName ?? 'Anggota'} — ${att.sessionTopic ?? 'Sesi'}`,
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
                            <span>
                                Halaman {page} dari {totalAttendancePages} ({filteredAttendances.length} data)
                            </span>
                            <div className="flex items-center gap-1">
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                >
                                    <ChevronLeft className="size-4" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    disabled={page >= totalAttendancePages}
                                    onClick={() => setPage((p) => Math.min(totalAttendancePages, p + 1))}
                                >
                                    <ChevronRight className="size-4" />
                                </Button>
                            </div>
                        </div>
                    </Card>
                </TabsContent>

                {/* TAB 3: KOREKSI KAS */}
                <TabsContent value="cash">
                    <Card className="glass-card overflow-hidden p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-border/50 hover:bg-transparent">
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead>Tipe &amp; Kategori</TableHead>
                                        <TableHead>Keterangan / Anggota</TableHead>
                                        <TableHead className="text-right">Nominal</TableHead>
                                        <TableHead className="text-right">Saldo Akhir</TableHead>
                                        <TableHead className="text-right">Hapus</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedCash.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-24 text-center text-xs text-muted-foreground">
                                                Tidak ada transaksi kas ditemukan.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        paginatedCash.map((tx) => (
                                            <TableRow key={tx.id} className="border-border/40">
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {formatDateShort(tx.transactionDate)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-2">
                                                        <Badge
                                                            variant={tx.type === 'IN' ? 'default' : 'destructive'}
                                                            className="font-mono text-[10px]"
                                                        >
                                                            {tx.type}
                                                        </Badge>
                                                        <span className="text-xs font-medium text-foreground">
                                                            {tx.category}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="max-w-xs truncate text-xs text-foreground">
                                                            {tx.description}
                                                        </span>
                                                        {tx.memberName && (
                                                            <span className="text-[11px] text-muted-foreground">
                                                                Anggota: {tx.memberName}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell
                                                    className={`text-right font-mono text-xs font-semibold ${
                                                        tx.type === 'IN'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600 dark:text-rose-400'
                                                    }`}
                                                >
                                                    {tx.type === 'IN' ? '+' : '-'}
                                                    {formatRupiah(tx.amount)}
                                                </TableCell>
                                                <TableCell className="text-right font-mono text-xs text-foreground">
                                                    {formatRupiah(tx.balanceAfter)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        className="text-destructive hover:text-destructive"
                                                        title="Hapus & Rekalkulasi Saldo"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                kind: 'cash',
                                                                id: tx.id,
                                                                label: `${tx.type} ${formatRupiah(tx.amount)} (${tx.description})`,
                                                            })
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/50 px-4 py-3 text-xs text-muted-foreground">
                            <span>
                                Halaman {page} dari {totalCashPages} ({filteredCash.length} transaksi)
                            </span>
                            <div className="flex items-center gap-1">
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    disabled={page <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                >
                                    <ChevronLeft className="size-4" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    disabled={page >= totalCashPages}
                                    onClick={() => setPage((p) => Math.min(totalCashPages, p + 1))}
                                >
                                    <ChevronRight className="size-4" />
                                </Button>
                            </div>
                        </div>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Delete Confirmation Dialog */}
            <Dialog open={Boolean(confirmDelete)} onOpenChange={(open) => !open && setConfirmDelete(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Penghapusan Data</DialogTitle>
                        <DialogDescription>
                            Anda akan menghapus <span className="font-semibold text-foreground">{confirmDelete?.label}</span>.
                            {confirmDelete?.kind === 'cash'
                                ? ' Saldo berjalan pada seluruh transaksi kas setelahnya akan direkalkulasi otomatis.'
                                : ' Tindakan ini bersifat permanen dan tidak dapat dibatalkan.'}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmDelete(null)}
                            disabled={isPending}
                        >
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={executeDelete} disabled={isPending}>
                            {isPending ? 'Memproses...' : 'Ya, Hapus Permanen'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

