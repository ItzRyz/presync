import { connection } from 'next/server';
import { listRolesWithUsageCount } from '@/lib/db/queries';
import { requireMenuAccess } from '@/lib/rbac';
import { RolesManagerClient } from '@/components/admin/roles-manager-client';

export const instant = false;

export default async function AdminRolesPage() {
    await connection();
    await requireMenuAccess('admin.roles');
    const roles = await listRolesWithUsageCount();

    return <RolesManagerClient roles={roles} />;
}

