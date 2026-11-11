import { redirect } from 'next/navigation';
import { listAllUsersWithRoles } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole, type RoleCode } from '@/lib/rbac';
import { UserRoleDialog } from '@/components/admin/user-role-dialog';
import { UserStatusActions } from '@/components/admin/user-status-actions';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

export default async function AdminUsersPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN'])) redirect('/dashboard');

    const allUsers = await listAllUsersWithRoles();

    return (
        <div className="grid gap-5">
            <div>
                <h1 className="font-heading text-xl font-semibold tracking-tight">
                    Manajemen Pengguna & Multi-Role (RBAC)
                </h1>
                <p className="text-sm text-muted-foreground">
                    Kelola hak akses multi-role, status aktif akun, dan reset password anggota.
                </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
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
                                const roles = u.userRoles.map((ur) => ur.role.code as RoleCode);
                                return (
                                    <TableRow key={u.id}>
                                        <TableCell>
                                            <span className="font-medium">{u.fullName}</span>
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
                                                {roles.map((r) => (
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
                                                <UserRoleDialog
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    currentRoles={roles}
                                                />
                                                <UserStatusActions
                                                    userId={u.id}
                                                    fullName={u.fullName}
                                                    barcodeId={u.barcodeId}
                                                    isActive={u.isActive}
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
