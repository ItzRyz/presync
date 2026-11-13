'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, ShieldCheck, UserCheck, Users } from 'lucide-react';
import type { RoleCode } from '@/lib/rbac';
import { CreateUserDialog } from '@/components/admin/create-user-dialog';
import { BulkImportUsersDialog } from '@/components/admin/bulk-import-users-dialog';
import { EditUserDialog } from '@/components/admin/edit-user-dialog';
import { DeleteUserDialog } from '@/components/admin/delete-user-dialog';
import { RoleManagerDialog } from '@/components/admin/role-manager-dialog';
import { UserRoleDialog } from '@/components/admin/user-role-dialog';
import { UserStatusActions } from '@/components/admin/user-status-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export type AdminUserRow = {
    id: string;
    email: string;
    fullName: string;
    barcodeId: string;
    batch: string;
    isActive: boolean;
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
    const [search, setSearch] = useState('');
    const [divisionFilter, setDivisionFilter] = useState('ALL');
    const [batchFilter, setBatchFilter] = useState('ALL');
    const [roleFilter, setRoleFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
    const [page, setPage] = useState(1);

    const batchOptions = useMemo(
        () =>
            Array.from(
                new Set([...batches.map((b) => b.code), ...users.map((u) => u.batch)])
            ).sort(),
        [batches, users]
    );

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

                        <select
                            aria-label="Filter divisi"
                            value={divisionFilter}
                            onChange={(e) => {
                                setDivisionFilter(e.target.value);
                                setPage(1);
                            }}
                            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                        >
                            <option value="ALL">Semua Divisi</option>
                            <option value="NONE">Tanpa Divisi</option>
                            {divisions.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter batch"
                            value={batchFilter}
                            onChange={(e) => {
                                setBatchFilter(e.target.value);
                                setPage(1);
                            }}
                            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                        >
                            <option value="ALL">Semua Batch</option>
                            {batchOptions.map((b) => (
                                <option key={b} value={b}>
                                    Batch {b}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter role"
                            value={roleFilter}
                            onChange={(e) => {
                                setRoleFilter(e.target.value);
                                setPage(1);
                            }}
                            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                        >
                            <option value="ALL">Semua Role</option>
                            {roles.map((r) => (
                                <option key={r.id} value={r.code}>
                                    {r.code}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter status"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                                setPage(1);
                            }}
                            className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                        >
                            <option value="ALL">Semua Status</option>
                            <option value="ACTIVE">Aktif</option>
                            <option value="INACTIVE">Nonaktif</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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
                                    colSpan={7}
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
                                            <span className="font-medium text-foreground">{u.fullName}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {u.email}
                                            </span>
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

