import { connection } from 'next/server';
import { requireMenuAccess } from '@/lib/rbac';
import { ensureDefaultMenusSeeded } from '@/lib/db/seed-menus';
import { listSemestersWithStats } from '@/lib/db/queries/semesters';
import { SemestersManagerClient } from '@/components/admin/semesters-manager-client';

export const instant = false;

export default async function AdminSemestersPage() {
    await connection();
    await ensureDefaultMenusSeeded();
    await requireMenuAccess('admin.semesters');

    const semesters = await listSemestersWithStats();

    return <SemestersManagerClient semesters={semesters} />;
}

