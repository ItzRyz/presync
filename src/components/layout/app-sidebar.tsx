'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    BookOpen,
    CalendarDays,
    History,
    IdCard,
    LogOut,
    Menu,
    ReceiptText,
    ScanLine,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import { logoutAction } from '@/lib/actions/auth.actions';
import type { RoleCode } from '@/lib/rbac';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';

type NavItem = {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles?: RoleCode[];
};

type NavGroup = {
    title: string;
    items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
    {
        title: 'Akademik & Absensi',
        items: [
            { href: '/dashboard', label: 'Kartu Anggota', icon: IdCard },
            { href: '/classes', label: 'Kelas & Sesi', icon: CalendarDays },
            {
                href: '/attendance/scan',
                label: 'Scan Absensi',
                icon: ScanLine,
                roles: ['ADMIN', 'CLASS_MANAGER'],
            },
            { href: '/attendance/history', label: 'Riwayat Absensi', icon: History },
        ],
    },
    {
        title: 'Keuangan Kas',
        items: [
            {
                href: '/finance/dues',
                label: 'Input Uang Kas',
                icon: Wallet,
                roles: ['ADMIN', 'TREASURER'],
            },
            { href: '/finance/transactions', label: 'Log Transaksi Kas', icon: ReceiptText },
            { href: '/finance/ledger', label: 'Buku Besar Kas', icon: BookOpen },
        ],
    },
    {
        title: 'Administrasi',
        items: [
            {
                href: '/admin/users',
                label: 'Manajemen Pengguna',
                icon: ShieldCheck,
                roles: ['ADMIN'],
            },
        ],
    },
];

function isRouteActive(pathname: string, href: string): boolean {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNavContent({
    user,
    pathname,
    onNavigate,
    showThemeToggle = true,
}: {
    user: {
        fullName: string;
        email: string;
        barcodeId: string;
        divisionName: string | null;
        roles: RoleCode[];
    };
    pathname: string;
    onNavigate?: () => void;
    showThemeToggle?: boolean;
}) {
    const visibleGroups = NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
            (item) => !item.roles || item.roles.some((role) => user.roles.includes(role))
        ),
    })).filter((group) => group.items.length > 0);

    return (
        <div className="flex h-full w-full min-w-0 flex-col justify-between gap-4">
            {/* Header / Brand */}
            <div className="flex items-center gap-3 border-b border-sidebar-border pb-3 shrink-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-xs">
                    P
                </div>
                <div className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate font-heading text-base font-semibold tracking-tight text-sidebar-foreground">
                        Presync ISC
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                        Informatics Study Club
                    </span>
                </div>
            </div>

            {/* Scrollable Nav & Profile */}
            <div className="flex flex-1 flex-col gap-4 min-w-0 overflow-y-auto pr-1">
                <div className="rounded-lg border border-sidebar-border bg-card/70 p-3 min-w-0 shrink-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground" title={user.fullName}>
                                {user.fullName}
                            </p>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                                {user.barcodeId}
                            </p>
                        </div>
                        {user.divisionName && (
                            <Badge variant="secondary" className="shrink-0 text-[10px] max-w-[105px] truncate">
                                {user.divisionName}
                            </Badge>
                        )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                        {user.roles.map((r) => (
                            <Badge key={r} variant="outline" className="font-mono text-[10px]">
                                {r}
                            </Badge>
                        ))}
                    </div>
                </div>

                <nav aria-label="Menu utama" className="grid gap-4 min-w-0">
                    {visibleGroups.map((group) => (
                        <div key={group.title} className="grid gap-1 min-w-0">
                            <p className="px-2.5 text-xs font-medium text-muted-foreground">
                                {group.title}
                            </p>
                            <div className="grid gap-0.5 min-w-0">
                                {group.items.map((item) => {
                                    const active = isRouteActive(pathname, item.href);
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={onNavigate}
                                            aria-current={active ? 'page' : undefined}
                                            className={cn(
                                                'flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors min-w-0',
                                                active
                                                    ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground ring-1 ring-sidebar-primary/25'
                                                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                                            )}
                                        >
                                            <Icon
                                                className={cn(
                                                    'size-4 shrink-0',
                                                    active
                                                        ? 'text-sidebar-primary'
                                                        : 'text-muted-foreground'
                                                )}
                                                aria-hidden="true"
                                            />
                                            <span className="truncate">{item.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>
            </div>

            {/* Logout Footer */}
            <form action={logoutAction} className="border-t border-sidebar-border pt-3 shrink-0">
                <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="w-full justify-center gap-2"
                >
                    <LogOut className="size-4" aria-hidden="true" />
                    Keluar Sesi
                </Button>
            </form>
        </div>
    );
}

export function AppSidebar({
    user,
}: {
    user: {
        fullName: string;
        email: string;
        barcodeId: string;
        divisionName: string | null;
        roles: RoleCode[];
    };
}) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <>
            {/* Top Bar khusus layar Mobile (< md) */}
            <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sidebar-border bg-sidebar/95 px-4 py-3 backdrop-blur-xs md:hidden">
                <div className="flex items-center gap-2.5">
                    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                        <SheetTrigger
                            render={
                                <Button
                                    variant="outline"
                                    size="icon"
                                    aria-label="Buka menu navigasi"
                                />
                            }
                        >
                            <Menu className="size-4" aria-hidden="true" />
                        </SheetTrigger>
                        <SheetContent side="left" className="w-72 bg-sidebar p-4 overflow-hidden">
                            <SheetHeader className="sr-only">
                                <SheetTitle>Navigasi Presync ISC</SheetTitle>
                            </SheetHeader>
                            <SidebarNavContent
                                user={user}
                                pathname={pathname}
                                onNavigate={() => setMobileOpen(false)}
                                showThemeToggle={false}
                            />
                        </SheetContent>
                    </Sheet>
                    <div>
                        <p className="font-heading text-sm font-semibold text-sidebar-foreground">
                            Presync ISC
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                            {user.barcodeId}
                        </p>
                    </div>
                </div>
                <ThemeToggle />
            </header>

            {/* Sidebar Desktop (>= md) */}
            <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar p-4 md:sticky md:top-0 md:flex md:h-screen md:flex-col overflow-hidden">
                <SidebarNavContent user={user} pathname={pathname} />
            </aside>
        </>
    );
}
