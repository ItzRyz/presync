import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ClassesSubnav } from '@/components/classes/classes-subnav';

export default async function ClassesLayout({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canManage = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);

    return (
        <div className="grid gap-6">
            <ClassesSubnav canManage={canManage} />
            {children}
        </div>
    );
}

