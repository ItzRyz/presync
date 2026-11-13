import { connection } from 'next/server';
import { listBatchesWithStats } from '@/lib/db/queries';
import { BatchesManagerClient } from '@/components/admin/batches-manager-client';

export const instant = false;

export default async function AdminBatchesPage() {
    await connection();
    const batches = await listBatchesWithStats();

    return <BatchesManagerClient batches={batches} />;
}

