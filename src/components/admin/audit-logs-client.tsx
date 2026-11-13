'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
    Activity,
    CalendarClock,
    Download,
    Eye,
    RotateCcw,
    Search,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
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
import type { AuditLogRow, AuditLogStats } from '@/lib/db/queries/audit';

interface AuditLogsClientProps {
    logs: AuditLogRow[];
    total: number;
    page: number;
    totalPages: number;
    stats: AuditLogStats;
    initialFilters: {
        module: string;
        action: string;
        search: string;
    };
}

const MODULE_OPTIONS = [
    { value: 'ALL', label: 'Semua Modul' },
    { value: 'AUTH', label: 'Autentikasi (AUTH)' },
    { value: 'PROFILE', label: 'Profil (PROFILE)' },
    { value: 'FINANCE', label: 'Keuangan (FINANCE)' },
    { value: 'ATTENDANCE', label: 'Presensi (ATTENDANCE)' },
    { value: 'CLASSES', label: 'Kelas & Sesi (CLASSES)' },
    { value: 'USERS', label: 'Pengguna (USERS)' },
    { value: 'DIVISIONS', label: 'Divisi (DIVISIONS)' },
    { value: 'BATCHES', label: 'Batch (BATCHES)' },
    { value: 'RBAC', label: 'Role (RBAC)' },
    { value: 'PERMISSIONS', label: 'Hak Akses (PERMISSIONS)' },
];

const ACTION_OPTIONS = [
    { value: 'ALL', label: 'Semua Aksi' },
    { value: 'CREATE', label: 'CREATE' },
    { value: 'UPDATE', label: 'UPDATE' },
    { value: 'DELETE', label: 'DELETE' },
    { value: 'IMPORT', label: 'IMPORT' },
    { value: 'LOGIN', label: 'LOGIN' },
    { value: 'REGISTER', label: 'REGISTER' },
    { value: 'RESET_PASSWORD', label: 'RESET_PASSWORD' },
    { value: 'PASSWORD_CHANGE', label: 'PASSWORD_CHANGE' },
    { value: 'ASSIGN', label: 'ASSIGN' },
    { value: 'REVOKE', label: 'REVOKE' },
    { value: 'CHECK_IN', label: 'CHECK_IN' },
];

function getActionBadgeClass(action: string): string {
    switch (action) {
        case 'CREATE':
        case 'REGISTER':
        case 'CHECK_IN':
            return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
        case 'UPDATE':
        case 'ASSIGN':
            return 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30';
        case 'DELETE':
        case 'REVOKE':
            return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';
        case 'IMPORT':
            return 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30';
        default:
            return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
    }
}

function formatDateTime(dateInput: Date | string): string {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'medium',
    }).format(date);
}

export function AuditLogsClient({
    logs,
    total,
    page,
    totalPages,
    stats,
    initialFilters,
}: AuditLogsClientProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [moduleFilter, setModuleFilter] = useState(initialFilters.module || 'ALL');
    const [actionFilter, setActionFilter] = useState(initialFilters.action || 'ALL');
    const [searchQuery, setSearchQuery] = useState(initialFilters.search || '');
    const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);

    const navigateWithFilters = (next: {
        module?: string;
        action?: string;
        search?: string;
        page?: number;
    }) => {
        const params = new URLSearchParams();
        const mod = next.module ?? moduleFilter;
        const act = next.action ?? actionFilter;
        const q = next.search ?? searchQuery;
        const pg = next.page ?? 1;

        if (mod && mod !== 'ALL') params.set('module', mod);
        if (act && act !== 'ALL') params.set('action', act);
        if (q.trim()) params.set('search', q.trim());
        if (pg > 1) params.set('page', String(pg));

        const qs = params.toString();
        startTransition(() => {
            router.push(qs ? `/admin/audit-logs?${qs}` : '/admin/audit-logs');
        });
    };

    const handleResetFilters = () => {
        setModuleFilter('ALL');
        setActionFilter('ALL');
        setSearchQuery('');
        startTransition(() => {
            router.push('/admin/audit-logs');
        });
    };

    const handleExportCsv = () => {
        const headers = ['Waktu', 'Aktor', 'Email', 'Modul', 'Aksi', 'Entitas', 'ID Entitas', 'Ringkasan'];
        const escapeCell = (val: unknown) => {
            const str = String(val ?? '');
            return `"${str.replace(/"/g, '""')}"`;
        };
        const rows = logs.map((log) => [
            formatDateTime(log.createdAt),
            log.actorName ?? 'Sistem',
            log.actorEmail ?? '-',
            log.module,
            log.action,
            log.entityType,
            log.entityId ?? '-',
            log.summary,
        ]);
        const csvContent = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `audit-logs-page-${page}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const hasActiveFilter =
        moduleFilter !== 'ALL' || actionFilter !== 'ALL' || searchQuery.trim().length > 0;

    return (
        <div className="space-y-6">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-border/60">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Total Log Tercatat
                        </CardTitle>
                        <Activity className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                        <div className="font-heading text-2xl font-bold">{stats.totalLogs}</div>
                        <p className="text-[11px] text-muted-foreground">Seluruh jejak transaksi</p>
                    </CardContent>
                </Card>

                <Card className="border-border/60">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Aktivitas Hari Ini
                        </CardTitle>
                        <CalendarClock className="h-4 w-4 text-emerald-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="font-heading text-2xl font-bold">{stats.todayLogs}</div>
                        <p className="text-[11px] text-muted-foreground">Event sejak pukul 00:00</p>
                    </CardContent>
                </Card>

                <Card className="border-border/60">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Aktor Aktif
                        </CardTitle>
                        <Users className="h-4 w-4 text-sky-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="font-heading text-2xl font-bold">{stats.uniqueActors}</div>
                        <p className="text-[11px] text-muted-foreground">Pengguna unik tercatat</p>
                    </CardContent>
                </Card>

                <Card className="border-border/60">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Event Autentikasi
                        </CardTitle>
                        <ShieldCheck className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="font-heading text-2xl font-bold">{stats.authLogs}</div>
                        <p className="text-[11px] text-muted-foreground">Login, daftar &amp; password</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filter & Action Bar */}
            <Card className="border-border/60">
                <CardContent className="pt-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        navigateWithFilters({ search: searchQuery, page: 1 });
                                    }
                                }}
                                placeholder="Cari ringkasan, nama aktor, email, atau ID entitas..."
                                className="h-9 pl-9"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Select
                                value={moduleFilter}
                                items={MODULE_OPTIONS}
                                onValueChange={(val) => {
                                    const nextMod = val ?? 'ALL';
                                    setModuleFilter(nextMod);
                                    navigateWithFilters({ module: nextMod, page: 1 });
                                }}
                            >
                                <SelectTrigger className="h-9 w-[180px]" aria-label="Filter Modul">
                                    <SelectValue placeholder="Pilih Modul" />
                                </SelectTrigger>
                                <SelectContent>
                                    {MODULE_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select
                                value={actionFilter}
                                items={ACTION_OPTIONS}
                                onValueChange={(val) => {
                                    const nextAct = val ?? 'ALL';
                                    setActionFilter(nextAct);
                                    navigateWithFilters({ action: nextAct, page: 1 });
                                }}
                            >
                                <SelectTrigger className="h-9 w-[180px]" aria-label="Filter Aksi">
                                    <SelectValue placeholder="Pilih Aksi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {ACTION_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Button
                                type="button"
                                size="sm"
                                className="h-9"
                                disabled={isPending}
                                onClick={() => navigateWithFilters({ search: searchQuery, page: 1 })}
                            >
                                Cari
                            </Button>

                            {hasActiveFilter && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-9"
                                    disabled={isPending}
                                    onClick={handleResetFilters}
                                >
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    Reset Filter
                                </Button>
                            )}

                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-9"
                                onClick={handleExportCsv}
                                disabled={logs.length === 0}
                            >
                                <Download className="mr-1.5 h-3.5 w-3.5" />
                                Export CSV
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Audit Logs Table */}
            <Card className="border-border/60">
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-border/60 bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">Waktu</th>
                                    <th className="px-4 py-3 font-medium">Aktor</th>
                                    <th className="px-4 py-3 font-medium">Modul</th>
                                    <th className="px-4 py-3 font-medium">Aksi</th>
                                    <th className="px-4 py-3 font-medium">Entitas</th>
                                    <th className="px-4 py-3 font-medium">Ringkasan</th>
                                    <th className="px-4 py-3 text-right font-medium">Detail</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {logs.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-4 py-10 text-center text-sm text-muted-foreground"
                                        >
                                            Belum ada catatan audit log yang sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    logs.map((log) => (
                                        <tr key={log.id} className="hover:bg-muted/30">
                                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                                {formatDateTime(log.createdAt)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-foreground">
                                                    {log.actorName ?? 'Sistem'}
                                                </div>
                                                {log.actorEmail && (
                                                    <div className="text-[11px] text-muted-foreground">
                                                        {log.actorEmail}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3">
                                                <Badge variant="outline" className="font-mono text-[10px]">
                                                    {log.module}
                                                </Badge>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3">
                                                <Badge
                                                    variant="outline"
                                                    className={`font-mono text-[10px] ${getActionBadgeClass(log.action)}`}
                                                >
                                                    {log.action}
                                                </Badge>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted-foreground">
                                                {log.entityType}
                                                {log.entityId ? ` #${log.entityId.slice(0, 8)}` : ''}
                                            </td>
                                            <td className="max-w-md px-4 py-3 text-foreground">
                                                {log.summary}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 text-right">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 px-2 text-xs"
                                                    onClick={() => setSelectedLog(log)}
                                                >
                                                    <Eye className="mr-1 h-3.5 w-3.5" />
                                                    Detail
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="flex flex-col items-center justify-between gap-2 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground sm:flex-row">
                        <div>
                            Menampilkan {logs.length} dari {total} log (Halaman {page} / {totalPages})
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8"
                                disabled={page <= 1 || isPending}
                                onClick={() => navigateWithFilters({ page: page - 1 })}
                            >
                                Sebelumnya
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8"
                                disabled={page >= totalPages || isPending}
                                onClick={() => navigateWithFilters({ page: page + 1 })}
                            >
                                Berikutnya
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Detail Modal */}
            <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Detail Audit Log</DialogTitle>
                        <DialogDescription>
                            {selectedLog ? `${selectedLog.module} · ${selectedLog.action} · ${formatDateTime(selectedLog.createdAt)}` : ''}
                        </DialogDescription>
                    </DialogHeader>

                    {selectedLog && (
                        <div className="space-y-4 text-xs">
                            <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/60 bg-muted/30 p-3 sm:grid-cols-2">
                                <div>
                                    <span className="text-muted-foreground">Aktor:</span>{' '}
                                    <span className="font-medium text-foreground">
                                        {selectedLog.actorName ?? 'Sistem'} ({selectedLog.actorEmail ?? '-'})
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground">Entitas:</span>{' '}
                                    <span className="font-mono text-foreground">
                                        {selectedLog.entityType} ({selectedLog.entityId ?? '-'})
                                    </span>
                                </div>
                                <div className="sm:col-span-2">
                                    <span className="text-muted-foreground">Ringkasan:</span>{' '}
                                    <span className="font-medium text-foreground">{selectedLog.summary}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div className="space-y-1.5">
                                    <div className="font-semibold text-muted-foreground">Before Data</div>
                                    <pre className="max-h-64 overflow-auto rounded-lg border border-border/60 bg-muted/40 p-3 font-mono text-[11px]">
                                        {selectedLog.beforeData
                                            ? JSON.stringify(selectedLog.beforeData, null, 2)
                                            : '— Tidak ada snapshot before —'}
                                    </pre>
                                </div>
                                <div className="space-y-1.5">
                                    <div className="font-semibold text-muted-foreground">After Data</div>
                                    <pre className="max-h-64 overflow-auto rounded-lg border border-border/60 bg-muted/40 p-3 font-mono text-[11px]">
                                        {selectedLog.afterData
                                            ? JSON.stringify(selectedLog.afterData, null, 2)
                                            : '— Tidak ada snapshot after —'}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

