import { connection } from 'next/server';
import { listBatchesWithStats, listSemesters } from '@/lib/db/queries';
import { BatchesManagerClient } from '@/components/admin/batches-manager-client';

export const instant = false;

export default async function AdminBatchesPage() {
    await connection();
    const [batches, semesters] = await Promise.all([
        listBatchesWithStats(),
        listSemesters(),
    ]);

    return <BatchesManagerClient batches={batches} semesters={semesters} />;
}

