import { connection } from 'next/server';
import { listDivisionsWithStats } from '@/lib/db/queries';
import { DivisionsManagerClient } from '@/components/admin/divisions-manager-client';

export const instant = false;

export default async function AdminDivisionsPage() {
    await connection();
    const divisions = await listDivisionsWithStats();

    return <DivisionsManagerClient divisions={divisions} />;
}

