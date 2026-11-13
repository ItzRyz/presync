import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { AdminSubnav } from '@/components/admin/admin-subnav';

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN'])) redirect('/dashboard');

    return (
        <div className="grid gap-6">
            <AdminSubnav />
            {children}
        </div>
    );
}

