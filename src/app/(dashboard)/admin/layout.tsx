import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { AdminHeader, AdminSidebar } from '@/components/admin/admin-sidebar';

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN'])) redirect('/forbidden');

    return (
        <div className="grid gap-6">
            <AdminHeader />
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <AdminSidebar />
                <div className="min-w-0 flex-1">{children}</div>
            </div>
        </div>
    );
}
