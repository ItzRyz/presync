import { connection } from 'next/server';
import { listRolesWithUsageCount } from '@/lib/db/queries';
import { RolesManagerClient } from '@/components/admin/roles-manager-client';

export const instant = false;

export default async function AdminRolesPage() {
    await connection();
    const roles = await listRolesWithUsageCount();

    return <RolesManagerClient roles={roles} />;
}

