import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { listAllRoles, listAllUsersWithRoles, listDivisions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { UsersTableClient } from '@/components/admin/users-table-client';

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

    return (
        <UsersTableClient
            users={allUsers}
            roles={allRoles}
            divisions={divisions}
            currentUserId={user.id}
        />
    );
}
