import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAllowedMenuKeysForUser, getCurrentUserWithRoles } from '@/lib/rbac';
import { ClassesSubnav } from '@/components/classes/classes-subnav';

export default async function ClassesLayout({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const allowedMenus = await getAllowedMenuKeysForUser(user.id, user.roles);

    return (
        <div className="grid gap-6">
            <ClassesSubnav allowedMenus={allowedMenus} />
            {children}
        </div>
    );
}
