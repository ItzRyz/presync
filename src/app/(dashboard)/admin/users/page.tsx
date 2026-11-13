import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ShieldCheck, UserCheck, Users } from 'lucide-react';
import { listAllRoles, listAllUsersWithRoles, listDivisions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole, type RoleCode } from '@/lib/rbac';
import { CreateUserDialog } from '@/components/admin/create-user-dialog';
import { BulkImportUsersDialog } from '@/components/admin/bulk-import-users-dialog';
import { EditUserDialog } from '@/components/admin/edit-user-dialog';
import { DeleteUserDialog } from '@/components/admin/delete-user-dialog';
import { RoleManagerDialog } from '@/components/admin/role-manager-dialog';
import { UserRoleDialog } from '@/components/admin/user-role-dialog';
import { UserStatusActions } from '@/components/admin/user-status-actions';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

export default async function AdminUsersPage() {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN'])) redirect('/dashboard');

    const [allUsers, allRoles, divisions] = await Promise.all([
        listAllUsersWithRoles(),
        listAllRoles(),
        listDivisions(),
    ]);

    const activeUsersCount = allUsers.filter((u) => u.isActive).length;
    const adminCount = allUsers.filter((u) => u.userRoles.some((ur) => ur.role.code === 'ADMIN')).length;

    return (
        <div className="grid gap-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Manajemen Pengguna & Multi-Role (RBAC)
                    </h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Kelola data pengguna, hak akses peran multi-role, dan master roles sistem.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <RoleManagerDialog roles={allRoles} />
                    <BulkImportUsersDialog />
                    <CreateUserDialog divisions={divisions} roles={allRoles} />
                </div>
            </div>

            {/* KPI Summary Row */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Users className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{allUsers.length}</span>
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

            <div className="overflow-hidden glass-card">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Nama Lengkap & Email</TableHead>
                            <TableHead>ID Anggota</TableHead>
                            <TableHead>Divisi</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Role Aktif</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {allUsers.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={6}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    Belum ada pengguna terdaftar di sistem.
                                </TableCell>
                            </TableRow>
                        ) : (
                            allUsers.map((u) => {
                                const userRolesList = u.userRoles.map((ur) => ur.role.code as RoleCode);
                                return (
                                    <TableRow key={u.id}>
                                        <TableCell>
                                            <span className="font-medium text-foreground">{u.fullName}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {u.email}
                                            </span>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs">
                                            {u.barcodeId}
                                        </TableCell>
                                        <TableCell>{u.division?.name ?? 'Tanpa divisi'}</TableCell>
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
                                                        divisionId: u.divisionId,
                                                    }}
                                                    divisions={divisions}
                                                />
                                                <UserRoleDialog
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    currentRoles={userRolesList}
                                                    availableRoles={allRoles}
                                                />
                                                <UserStatusActions
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    barcodeId={u.barcodeId}
                                                    isActive={u.isActive}
                                                    isSelf={u.id === user.id}
                                                />
                                                <DeleteUserDialog
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    barcodeId={u.barcodeId}
                                                    isSelf={u.id === user.id}
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
