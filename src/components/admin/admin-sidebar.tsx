'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    Building2,
    CalendarRange,
    History,
    KeyRound,
    Layers,
    LayoutDashboard,
    PanelLeftClose,
    PanelLeftOpen,
    Settings2,
    Shield,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type AdminNavItem = {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
};

type AdminNavGroup = {
    title: string;
    items: AdminNavItem[];
};

const ADMIN_GROUPS: AdminNavGroup[] = [
    {
        title: 'Ringkasan',
        items: [{ href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true }],
    },
    {
        title: 'Akses & Master',
        items: [
            { href: '/admin/users', label: 'Pengguna & RBAC', icon: Users },
            { href: '/admin/roles', label: 'Master Roles', icon: Shield },
            { href: '/admin/permissions', label: 'Hak Akses Menu', icon: KeyRound },
            { href: '/admin/divisions', label: 'Master Divisi', icon: Building2 },
            { href: '/admin/batches', label: 'Master Batch', icon: Layers },
            { href: '/admin/semesters', label: 'Master Semester', icon: CalendarRange },
        ],
    },
    {
        title: 'Operasional',
        items: [
            { href: '/admin/operations', label: 'Kelas, Presensi & Kas', icon: Settings2 },
            { href: '/admin/audit-logs', label: 'Audit Log', icon: History },
        ],
    },
];

const ALL_ADMIN_ITEMS = ADMIN_GROUPS.flatMap((g) => g.items);

export function AdminHeader() {
    return (
        <div className="border-b border-border/60 pb-5">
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
    );
}

export function AdminSidebar() {
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);

    const isItemActive = (item: AdminNavItem) =>
        item.exact ? pathname === item.href : pathname.startsWith(item.href);

    return (
        <>
            {/* Mobile Horizontal Scrollable Pill Strip (< lg) */}
            <nav
                aria-label="Navigasi Admin Mobile"
                className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-border/60 bg-muted/40 p-1.5 backdrop-blur-md lg:hidden"
            >
                {ALL_ADMIN_ITEMS.map((item) => {
                    const active = isItemActive(item);
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all',
                                active
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/60 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-card/40'
                            )}
                        >
                            <Icon className="size-3.5 shrink-0" />
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Desktop Collapsible Frosted Glass Sidebar (lg+) */}
            <aside
                aria-label="Sidebar Admin Console"
                className={cn(
                    'glass-card sticky top-24 hidden shrink-0 flex-col gap-4 p-3 transition-all duration-200 lg:flex',
                    collapsed ? 'w-[68px]' : 'w-64'
                )}
            >
                <div
                    className={cn(
                        'flex items-center border-b border-border/50 pb-2.5',
                        collapsed ? 'justify-center' : 'justify-between px-1.5'
                    )}
                >
                    {!collapsed && (
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Menu Admin
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => setCollapsed((prev) => !prev)}
                        title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                        aria-label={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                    >
                        {collapsed ? (
                            <PanelLeftOpen className="size-4" />
                        ) : (
                            <PanelLeftClose className="size-4" />
                        )}
                    </button>
                </div>

                <nav className="flex flex-col gap-4">
                    {ADMIN_GROUPS.map((group) => (
                        <div key={group.title} className="flex flex-col gap-1">
                            {!collapsed && (
                                <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                                    {group.title}
                                </span>
                            )}
                            {group.items.map((item) => {
                                const active = isItemActive(item);
                                const Icon = item.icon;
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        title={collapsed ? item.label : undefined}
                                        className={cn(
                                            'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-all',
                                            collapsed && 'justify-center px-0',
                                            active
                                                ? 'bg-primary/12 text-primary font-semibold ring-1 ring-primary/25 shadow-2xs'
                                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                                        )}
                                    >
                                        <Icon className="size-4 shrink-0" />
                                        {!collapsed && <span className="truncate">{item.label}</span>}
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>
            </aside>
        </>
    );
}

