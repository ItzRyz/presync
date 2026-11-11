import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logoutAction } from '@/lib/actions/auth.actions';
import { getCurrentUserWithRoles, hasAnyRole, type RoleCode } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const instant = false;

type NavItem = { href: string; label: string; roles?: RoleCode[] };

// Tanpa `roles` = terlihat oleh semua user yang login.
const NAV_ITEMS: NavItem[] = [
    { href: '/dashboard', label: 'Kartu Anggota' },
    { href: '/classes', label: 'Kelas & Sesi' },
    { href: '/attendance/scan', label: 'Scan Absensi', roles: ['ADMIN', 'CLASS_MANAGER'] },
    { href: '/attendance/history', label: 'Riwayat Absensi' },
    { href: '/finance/dues', label: 'Input Uang Kas', roles: ['ADMIN', 'TREASURER'] },
    { href: '/finance/transactions', label: 'Log Transaksi Kas' },
    { href: '/finance/ledger', label: 'Buku Besar Kas' },
    { href: '/admin/users', label: 'Manajemen Role', roles: ['ADMIN'] },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const visibleItems = NAV_ITEMS.filter((item) => !item.roles || hasAnyRole(user.roles, item.roles));

    return (
        <div className="flex min-h-screen flex-col md:flex-row">
            <aside className="flex flex-col gap-4 border-b p-4 md:w-60 md:border-r md:border-b-0">
                <div className="grid gap-1">
                    <p className="text-sm font-semibold">ISC Absensi & Kas</p>
                    <p className="truncate text-xs text-muted-foreground">{user.fullName}</p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                        {user.roles.map((r) => (
                            <Badge key={r} variant="outline">
                                {r}
                            </Badge>
                        ))}
                    </div>
                </div>
                <nav className="flex flex-wrap gap-1 md:flex-col">
                    {visibleItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
                <form action={logoutAction} className="md:mt-auto">
                    <Button type="submit" variant="outline" size="sm" className="w-full">
                        Keluar
                    </Button>
                </form>
            </aside>
            <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
    );
}
