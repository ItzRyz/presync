'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    Building2,
    KeyRound,
    LayoutDashboard,
    Settings2,
    Shield,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ADMIN_TABS = [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
    { href: '/admin/users', label: 'Pengguna & RBAC', icon: Users },
    { href: '/admin/roles', label: 'Master Roles', icon: Shield },
    { href: '/admin/divisions', label: 'Divisi', icon: Building2 },
    { href: '/admin/operations', label: 'Kelas, Presensi & Kas', icon: Settings2 },
    { href: '/admin/permissions', label: 'Hak Akses Menu', icon: KeyRound },
];

export function AdminSubnav() {
    const pathname = usePathname();

    return (
        <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                        Admin Console
                    </span>
                </div>
                <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground">
                    Pusat Administrasi Presync ISC
                </h1>
                <p className="text-xs text-muted-foreground">
                    Kelola pengguna, hak akses multi-role, master divisi, dan kendali operasional sistem.
                </p>
            </div>

            <nav
                aria-label="Sub-navigasi Admin"
                className="flex flex-wrap items-center gap-1 rounded-2xl border border-border/60 bg-muted/40 p-1 backdrop-blur-md shadow-2xs"
            >
                {ADMIN_TABS.map((tab) => {
                    const isActive = tab.exact
                        ? pathname === tab.href
                        : pathname.startsWith(tab.href);
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all',
                                isActive
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/60 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-card/40'
                            )}
                        >
                            <Icon
                                className={cn('size-3.5', isActive ? 'text-primary' : 'text-muted-foreground')}
                            />
                            <span>{tab.label}</span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}

