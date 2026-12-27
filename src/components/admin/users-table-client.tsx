'use client';

import { useMemo, useState } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    RotateCcw,
    Search,
    ShieldCheck,
    UserCheck,
    Users,
} from 'lucide-react';
import type { RoleCode } from '@/lib/rbac';
import { CreateUserDialog } from '@/components/admin/create-user-dialog';
import { BulkExportCodesDialog } from '@/components/admin/bulk-export-codes-dialog';
import { BulkImportUsersDialog } from '@/components/admin/bulk-import-users-dialog';
import { EditUserDialog } from '@/components/admin/edit-user-dialog';
import { ExportUserCodeDialog } from '@/components/admin/export-user-code-dialog';
import { DeleteUserDialog } from '@/components/admin/delete-user-dialog';
import { RoleManagerDialog } from '@/components/admin/role-manager-dialog';
import { UserRoleDialog } from '@/components/admin/user-role-dialog';
import { UserStatusActions } from '@/components/admin/user-status-actions';
import { MemberPhoto } from '@/components/member-photo';
import { PhotoUploadButton } from '@/components/photo-upload-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useTableState } from '@/stores/table-store';

export type AdminUserRow = {
    id: string;
    email: string;
    fullName: string;
    barcodeId: string;
    batch: string;
    isActive: boolean;
    hasPassword: boolean;
    photoVersion: number | null;
    divisionId: string | null;
    division: { id: string; code: string; name: string } | null;
    userRoles: {
        userId: string;
        roleId: string;
        role: { id: string; code: string; name: string; description: string | null };
    }[];
};

type RoleOption = { id: string; code: string; name: string; description: string | null };
type DivisionOption = { id: string; name: string };
type BatchOption = { id: string; code: string; name: string };

const PAGE_SIZE = 10;

export function UsersTableClient({
    users,
    roles,
    divisions,
    batches,
    currentUserId,
}: {
    users: AdminUserRow[];
    roles: RoleOption[];
    divisions: DivisionOption[];
    batches: BatchOption[];
    currentUserId: string;
}) {
    const [search, setSearch] = useTableState<string>('users.search', '');
    const [divisionFilter, setDivisionFilter] = useTableState<string>('users.divisionFilter', 'ALL');
    const [batchFilter, setBatchFilter] = useTableState<string>('users.batchFilter', 'ALL');
    const [roleFilter, setRoleFilter] = useTableState<string>('users.roleFilter', 'ALL');
    const [statusFilter, setStatusFilter] = useTableState<'ALL' | 'ACTIVE' | 'INACTIVE'>('users.statusFilter', 'ALL');
    const [page, setPage] = useTableState<number>('users.page', 1);

    const batchOptions = useMemo(
        () =>
            Array.from(
                new Set([...batches.map((b) => b.code), ...users.map((u) => u.batch)])
            ).sort(),
        [batches, users]
    );

    const divisionFilterItems = useMemo(
        () => [
            { value: 'ALL', label: 'Semua Divisi' },
            { value: 'NONE', label: 'Tanpa Divisi' },
            ...divisions.map((d) => ({ value: d.id, label: d.name })),
        ],
        [divisions]
    );

    const batchFilterItems = useMemo(
        () => [
            { value: 'ALL', label: 'Semua Batch' },
            ...batchOptions.map((b) => ({ value: b, label: `Batch ${b}` })),
        ],
        [batchOptions]
    );

    const roleFilterItems = useMemo(
        () => [
            { value: 'ALL', label: 'Semua Role' },
            ...roles.map((r) => ({ value: r.code, label: r.code })),
        ],
        [roles]
    );

    const statusFilterItems = [
        { value: 'ALL', label: 'Semua Status' },
        { value: 'ACTIVE', label: 'Aktif' },
        { value: 'INACTIVE', label: 'Nonaktif' },
    ];

    const hasActiveFilters =
        search.trim() !== '' ||
        divisionFilter !== 'ALL' ||
        batchFilter !== 'ALL' ||
        roleFilter !== 'ALL' ||
        statusFilter !== 'ALL';

    function resetFilters() {
        setSearch('');
        setDivisionFilter('ALL');
        setBatchFilter('ALL');
        setRoleFilter('ALL');
        setStatusFilter('ALL');
        setPage(1);
    }

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return users.filter((u) => {
            if (q) {
                const match =
                    u.fullName.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    u.barcodeId.toLowerCase().includes(q) ||
                    u.batch.toLowerCase().includes(q);
                if (!match) return false;
            }
            if (divisionFilter !== 'ALL') {
                if (divisionFilter === 'NONE' && u.divisionId !== null) return false;
                if (divisionFilter !== 'NONE' && u.divisionId !== divisionFilter) return false;
            }
            if (batchFilter !== 'ALL' && u.batch !== batchFilter) return false;
            if (roleFilter !== 'ALL') {
                if (!u.userRoles.some((ur) => ur.role.code === roleFilter)) return false;
            }
            if (statusFilter === 'ACTIVE' && !u.isActive) return false;
            if (statusFilter === 'INACTIVE' && u.isActive) return false;
            return true;
        });
    }, [users, search, divisionFilter, batchFilter, roleFilter, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

    const filteredExportUsers = useMemo(
        () =>
            filtered.map((u) => ({
                id: u.id,
                fullName: u.fullName,
                barcodeId: u.barcodeId,
                divisionName: u.division?.name ?? null,
                batch: u.batch,
            })),
        [filtered]
    );

    const selectedExportUsers = useMemo(
        () => filteredExportUsers.filter((u) => selectedIds.has(u.id)),
        [filteredExportUsers, selectedIds]
    );

    const allFilteredSelected =
        filtered.length > 0 && filtered.every((u) => selectedIds.has(u.id));

    function toggleSelectAllFiltered() {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (allFilteredSelected) {
                for (const u of filtered) next.delete(u.id);
            } else {
                for (const u of filtered) next.add(u.id);
            }
            return next;
        });
    }

    function toggleSelectUser(userId: string) {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    }

    const activeUsersCount = users.filter((u) => u.isActive).length;
    const adminCount = users.filter((u) => u.userRoles.some((ur) => ur.role.code === 'ADMIN')).length;

    return (
        <div className="grid gap-6">
            {/* KPI Row */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Users className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{users.length}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Pengguna Terdaftar</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <UserCheck className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{activeUsersCount}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Akun Aktif</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <ShieldCheck className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{adminCount}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Administrator Sistem</p>
                    </div>
                </Card>
            </div>

            {/* Action & Filter Toolbar */}
            <Card className="glass-card p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-1 flex-wrap items-center gap-2.5">
                        <div className="relative w-full sm:w-64">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari nama, email, atau barcode..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>

                        <Select
                            value={divisionFilter}
                            onValueChange={(val) => {
                                setDivisionFilter((val as string) || 'ALL');
                                setPage(1);
                            }}
                            items={divisionFilterItems}
                        >
                            <SelectTrigger aria-label="Filter divisi" className="h-9 min-w-[140px] text-xs">
                                <SelectValue placeholder="Semua Divisi" />
                            </SelectTrigger>
                            <SelectContent>
                                {divisionFilterItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={batchFilter}
                            onValueChange={(val) => {
                                setBatchFilter((val as string) || 'ALL');
                                setPage(1);
                            }}
                            items={batchFilterItems}
                        >
                            <SelectTrigger aria-label="Filter batch" className="h-9 min-w-[130px] text-xs">
                                <SelectValue placeholder="Semua Batch" />
                            </SelectTrigger>
                            <SelectContent>
                                {batchFilterItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={roleFilter}
                            onValueChange={(val) => {
                                setRoleFilter((val as string) || 'ALL');
                                setPage(1);
                            }}
                            items={roleFilterItems}
                        >
                            <SelectTrigger aria-label="Filter role" className="h-9 min-w-[130px] text-xs">
                                <SelectValue placeholder="Semua Role" />
                            </SelectTrigger>
                            <SelectContent>
                                {roleFilterItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={statusFilter}
                            onValueChange={(val) => {
                                setStatusFilter(((val as string) || 'ALL') as 'ALL' | 'ACTIVE' | 'INACTIVE');
                                setPage(1);
                            }}
                            items={statusFilterItems}
                        >
                            <SelectTrigger aria-label="Filter status" className="h-9 min-w-[130px] text-xs">
                                <SelectValue placeholder="Semua Status" />
                            </SelectTrigger>
                            <SelectContent>
                                {statusFilterItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                onClick={resetFilters}
                            >
                                <RotateCcw className="size-3.5" />
                                Reset Filter
                            </Button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <BulkExportCodesDialog
                            selectedUsers={selectedExportUsers}
                            filteredUsers={filteredExportUsers}
                        />
                        <RoleManagerDialog roles={roles} />
                        <BulkImportUsersDialog />
                        <CreateUserDialog divisions={divisions} roles={roles} batches={batches} />
                    </div>
                </div>
            </Card>

            {/* Data Table */}
            <div className="overflow-hidden glass-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead className="w-10">
                                <input
                                    type="checkbox"
                                    aria-label="Pilih semua pengguna sesuai filter"
                                    checked={allFilteredSelected}
                                    onChange={toggleSelectAllFiltered}
                                    className="h-4 w-4 rounded border-border accent-primary"
                                />
                            </TableHead>
                            <TableHead>Nama Lengkap & Email</TableHead>
                            <TableHead>ID ISC</TableHead>
                            <TableHead>Batch</TableHead>
                            <TableHead>Divisi</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Role Aktif</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginated.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={8}
                                    className="py-10 text-center text-xs text-muted-foreground"
                                >
                                    Tidak ada pengguna yang cocok dengan filter pencarian.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginated.map((u) => {
                                const userRolesList = u.userRoles.map((ur) => ur.role.code as RoleCode);
                                return (
                                    <TableRow key={u.id}>
                                        <TableCell>
                                            <input
                                                type="checkbox"
                                                aria-label={`Pilih ${u.fullName}`}
                                                checked={selectedIds.has(u.id)}
                                                onChange={() => toggleSelectUser(u.id)}
                                                className="h-4 w-4 rounded border-border accent-primary"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <MemberPhoto
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    version={u.photoVersion}
                                                    className="size-10 text-xs"
                                                />
                                                <div>
                                                    <span className="font-medium text-foreground">{u.fullName}</span>
                                                    <span className="block text-xs text-muted-foreground">
                                                        {u.email}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs">{u.barcodeId}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="font-mono text-[11px]">
                                                {u.batch}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            {u.division?.name ?? 'Tanpa divisi'}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={u.isActive ? 'default' : 'outline'}>
                                                {u.isActive ? 'Aktif' : 'Nonaktif'}
                                            </Badge>
                                            {u.isActive && !u.hasPassword && (
                                                <span className="mt-1 block text-[11px] text-muted-foreground">
                                                    Belum buat password
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap gap-1">
                                                {userRolesList.map((r) => (
                                                    <Badge
                                                        key={r}
                                                        variant="secondary"
                                                        className="font-mono text-[10px]"
                                                    >
                                                        {r}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                <PhotoUploadButton
                                                    userId={u.id}
                                                    label={u.photoVersion === null ? 'Pasang Foto' : 'Ganti Foto'}
                                                />
                                                <ExportUserCodeDialog
                                                    user={{
                                                        fullName: u.fullName,
                                                        email: u.email,
                                                        barcodeId: u.barcodeId,
                                                        batch: u.batch,
                                                        divisionName: u.division?.name ?? null,
                                                        roles: userRolesList,
                                                    }}
                                                />
                                                <EditUserDialog
                                                    user={{
                                                        id: u.id,
                                                        fullName: u.fullName,
                                                        email: u.email,
                                                        barcodeId: u.barcodeId,
                                                        batch: u.batch,
                                                        divisionId: u.divisionId,
                                                    }}
                                                    divisions={divisions}
                                                    batches={batches}
                                                />
                                                <UserRoleDialog
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    currentRoles={userRolesList}
                                                    availableRoles={roles}
                                                />
                                                <UserStatusActions
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    barcodeId={u.barcodeId}
                                                    isActive={u.isActive}
                                                    hasPassword={u.hasPassword}
                                                    isSelf={u.id === currentUserId}
                                                />
                                                <DeleteUserDialog
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    barcodeId={u.barcodeId}
                                                    isSelf={u.id === currentUserId}
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>

                {/* Pagination Footer */}
                <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
                    <span>
                        Menampilkan {paginated.length} dari {filtered.length} pengguna
                    </span>
                    <div className="flex items-center gap-1.5">
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2"
                            disabled={currentPage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            <ChevronLeft className="size-3.5" />
                        </Button>
                        <span className="font-mono px-2">
                            {currentPage} / {totalPages}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            <ChevronRight className="size-3.5" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

