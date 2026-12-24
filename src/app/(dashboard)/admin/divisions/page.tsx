import { connection } from 'next/server';
import { listDivisionsWithStats } from '@/lib/db/queries';
import { requireMenuAccess } from '@/lib/rbac';
import { DivisionsManagerClient } from '@/components/admin/divisions-manager-client';

export const instant = false;

export default async function AdminDivisionsPage() {
    await connection();
    await requireMenuAccess('admin.divisions');
    const divisions = await listDivisionsWithStats();

    return <DivisionsManagerClient divisions={divisions} />;
}

