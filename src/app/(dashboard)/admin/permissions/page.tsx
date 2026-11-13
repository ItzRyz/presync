import { connection } from 'next/server';
import { getPermissionsWorkspaceData } from '@/lib/db/queries';
import { PermissionsManagerClient } from '@/components/admin/permissions-manager-client';

export const instant = false;

export default async function AdminPermissionsPage() {
    await connection();
    const data = await getPermissionsWorkspaceData();

    return (
        <PermissionsManagerClient
            menus={data.menus}
            roles={data.roles}
            rolePermissions={data.rolePermissions}
            users={data.users}
            userOverrides={data.userOverrides}
        />
    );
}

