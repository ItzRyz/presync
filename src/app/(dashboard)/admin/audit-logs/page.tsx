import { connection } from 'next/server';
import { requireMenuAccess } from '@/lib/rbac';
import { ensureDefaultMenusSeeded } from '@/lib/db/seed-menus';
import { getAuditLogs, getAuditLogStats } from '@/lib/db/queries/audit';
import { AuditLogsClient } from '@/components/admin/audit-logs-client';

export const instant = false;

interface AdminAuditLogsPageProps {
    searchParams: Promise<{
        module?: string;
        action?: string;
        search?: string;
        page?: string;
    }>;
}

export default async function AdminAuditLogsPage({ searchParams }: AdminAuditLogsPageProps) {
    await connection();
    await ensureDefaultMenusSeeded();
    await requireMenuAccess('admin.audit');

    const resolvedParams = await searchParams;
    const moduleFilter = resolvedParams.module ?? 'ALL';
    const actionFilter = resolvedParams.action ?? 'ALL';
    const searchQuery = resolvedParams.search ?? '';
    const page = Math.max(1, Number(resolvedParams.page ?? '1') || 1);

    const [result, stats] = await Promise.all([
        getAuditLogs({
            module: moduleFilter,
            action: actionFilter,
            search: searchQuery,
            page,
            limit: 20,
        }),
        getAuditLogStats(),
    ]);

    return (
        <AuditLogsClient
            logs={result.logs}
            total={result.total}
            page={result.page}
            totalPages={result.totalPages}
            stats={stats}
            initialFilters={{
                module: moduleFilter,
                action: actionFilter,
                search: searchQuery,
            }}
        />
    );
}

