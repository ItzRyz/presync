import { connection } from 'next/server';
import { listBatchesWithStats, listSemesters } from '@/lib/db/queries';
import { requireMenuAccess } from '@/lib/rbac';
import { BatchesManagerClient } from '@/components/admin/batches-manager-client';

export const instant = false;

export default async function AdminBatchesPage() {
    await connection();
    await requireMenuAccess('admin.batches');
    const [batches, semesters] = await Promise.all([
        listBatchesWithStats(),
        listSemesters(),
    ]);

    return <BatchesManagerClient batches={batches} semesters={semesters} />;
}

