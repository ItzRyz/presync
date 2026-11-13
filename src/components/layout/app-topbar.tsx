'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    BarChart3,
    BookOpen,
    Calendar,
    CalendarDays,
    ChevronDown,
    History,
    IdCard,
    LogOut,
    Menu,
    ReceiptText,
    ScanLine,
    ShieldCheck,
    UserCog,
    Wallet,
} from 'lucide-react';
import { logoutAction } from '@/lib/actions/auth.actions';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export type RoleCode = 'ADMIN' | 'CLASS_MANAGER' | 'TREASURER' | 'MEMBER' | string;

function hasRole(userRoles: RoleCode[], allowed: RoleCode[]): boolean {
    return allowed.some((r) => userRoles.includes(r));
}
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';

type TopbarUser = {
    fullName: string;
    email: string;
    barcodeId: string;
    divisionName: string | null;
    roles: RoleCode[];
    allowedMenus?: string[];
};

export function AppTopbar({ user }: { user: TopbarUser }) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);

    const hasMenu = (key: string, fallback: boolean) =>
        user.allowedMenus ? user.allowedMenus.includes(key) : fallback;

    const canDashboard = hasMenu('dashboard', true);
    const canClassesList = hasMenu('classes.list', true);
    const canScan = hasMenu('classes.scan', hasRole(user.roles, ['ADMIN', 'CLASS_MANAGER']));
    const canHistory = hasMenu('classes.history', true);
    const canAnyClasses = canClassesList || canScan || canHistory;

    const canFinanceDash = hasMenu('finance.dashboard', true);
    const canManageFinance = hasMenu('finance.dues', hasRole(user.roles, ['ADMIN', 'TREASURER']));
    const canFinanceTx = hasMenu('finance.transactions', true);
    const canFinanceLedger = hasMenu('finance.ledger', true);
    const canAnyFinance = canFinanceDash || canManageFinance || canFinanceTx || canFinanceLedger;

    const isAdmin = hasMenu('admin.console', hasRole(user.roles, ['ADMIN']));

    const isDashboardActive = pathname === '/dashboard';
    const isClassesActive = pathname.startsWith('/classes') || pathname.startsWith('/attendance');
    const isFinanceActive = pathname.startsWith('/finance');
    const isAdminActive = pathname.startsWith('/admin');

    const initials = user.fullName
        ? user.fullName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()
        : 'IS';

    return (
        <header className="sticky top-0 z-30 w-full backdrop-blur-xl bg-card/70 border-b border-border/50 transition-all">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                {/* 1. Left: Brand Logo & Mobile Trigger */}
                <div className="flex items-center gap-3">
                    {/* Mobile Menu Sheet Drawer */}
                    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                        <SheetTrigger
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="lg:hidden size-9 rounded-full"
                                    aria-label="Buka menu navigasi"
                                >
                                    <Menu className="size-5" />
                                </Button>
                            }
                        />
                        <SheetContent side="left" className="w-72 p-5 bg-card/95 backdrop-blur-xl">
                            <SheetHeader className="pb-4 border-b border-border/60">
                                <SheetTitle className="flex items-center gap-2.5">
                                    <div className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold shadow-xs">
                                        P
                                    </div>
                                    <span className="font-heading font-bold text-foreground">
                                        Presync ISC
                                    </span>
                                </SheetTitle>
                            </SheetHeader>

                            {/* Mobile User Summary */}
                            <div className="my-4 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs">
                                <p className="font-semibold text-foreground truncate">{user.fullName}</p>
                                <p className="font-mono text-muted-foreground">{user.barcodeId}</p>
                                <div className="mt-2 flex flex-wrap gap-1">
                                    {user.roles.map((r) => (
                                        <Badge key={r} variant="outline" className="font-mono text-[9px]">
                                            {r}
                                        </Badge>
                                    ))}
                                </div>
                            </div>

                            {/* Mobile Nav Links */}
                            <div className="grid gap-1 py-2 text-sm font-medium">
                                <Link
                                    href="/dashboard"
                                    onClick={() => setMobileOpen(false)}
                                    className={cn(
                                        'flex items-center gap-2.5 rounded-lg px-3 py-2 transition-colors',
                                        isDashboardActive
                                            ? 'bg-primary/10 text-primary font-semibold'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                                    )}
                                >
                                    <IdCard className="size-4" />
                                    Dashboard
                                </Link>
                                <div className="pt-2 text-xs font-semibold text-muted-foreground uppercase px-3">
                                    Kelas &amp; Presensi
                                </div>
                                <Link
                                    href="/classes"
                                    onClick={() => setMobileOpen(false)}
                                    className={cn(
                                        'flex items-center gap-2.5 rounded-lg px-3 py-2 transition-colors',
                                        isClassesActive
                                            ? 'bg-primary/10 text-primary font-semibold'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                                    )}
                                >
                                    <CalendarDays className="size-4" />
                                    Jadwal Kelas
                                </Link>
                                {canScan && (
                                    <Link
                                        href="/classes/scan"
                                        onClick={() => setMobileOpen(false)}
                                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    >
                                        <ScanLine className="size-4" />
                                        Stasiun Scanner
                                    </Link>
                                )}
                                <Link
                                    href="/classes/history"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                >
                                    <History className="size-4" />
                                    Riwayat Presensi
                                </Link>

                                <div className="pt-2 text-xs font-semibold text-muted-foreground uppercase px-3">
                                    Keuangan Kas
                                </div>
                                <Link
                                    href="/finance"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                >
                                    <BarChart3 className="size-4" />
                                    Dashboard Keuangan
                                </Link>
                                {canManageFinance && (
                                    <Link
                                        href="/finance/dues"
                                        onClick={() => setMobileOpen(false)}
                                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    >
                                        <Wallet className="size-4" />
                                        Input Uang Kas
                                    </Link>
                                )}
                                <Link
                                    href="/finance/transactions"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                >
                                    <ReceiptText className="size-4" />
                                    Log Transaksi
                                </Link>
                                <Link
                                    href="/finance/ledger"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                >
                                    <BookOpen className="size-4" />
                                    Buku Besar
                                </Link>

                                {isAdmin && (
                                    <>
                                        <div className="pt-2 text-xs font-semibold text-muted-foreground uppercase px-3">
                                            Administrasi
                                        </div>
                                        <Link
                                            href="/admin"
                                            onClick={() => setMobileOpen(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                        >
                                            <ShieldCheck className="size-4" />
                                            Console Admin
                                        </Link>
                                    </>
                                )}
                            </div>

                            <form action={logoutAction} className="mt-6 border-t border-border/60 pt-4">
                                <Button
                                    type="submit"
                                    variant="outline"
                                    size="sm"
                                    className="w-full justify-center gap-2"
                                >
                                    <LogOut className="size-4" />
                                    Keluar Sesi
                                </Button>
                            </form>
                        </SheetContent>
                    </Sheet>

                    {/* Desktop Brand Logo */}
                    <Link href="/dashboard" className="flex items-center gap-2.5 group">
                        <div className="flex size-9 items-center justify-center rounded-2xl bg-linear-to-tr from-primary to-primary/80 text-primary-foreground font-bold shadow-md shadow-primary/20 transition-transform group-hover:scale-105">
                            P
                        </div>
                        <div className="hidden sm:block">
                            <span className="font-heading text-base font-bold tracking-tight text-foreground">
                                Presync ISC
                            </span>
                            <span className="block text-[10px] text-muted-foreground font-medium -mt-0.5">
                                Informatics Study Club
                            </span>
                        </div>
                    </Link>
                </div>

                {/* 2. Center: Executive Pill Navigation Bar (Desktop) */}
                <nav className="hidden lg:flex items-center rounded-full border border-border/50 bg-muted/40 p-1 backdrop-blur-md shadow-2xs">
                    {/* Dashboard Tab */}
                    {canDashboard && (
                        <Link
                            href="/dashboard"
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-medium transition-all',
                                isDashboardActive
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/50 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            Dashboard
                        </Link>
                    )}

                    {/* Classes & Attendance Unified Tab */}
                    {canAnyClasses && (
                        <Link
                            href={canClassesList ? '/classes' : canScan ? '/classes/scan' : '/classes/history'}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-medium transition-all',
                                isClassesActive
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/50 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            Kelas &amp; Presensi
                        </Link>
                    )}

                    {/* Finance Dropdown */}
                    {canAnyFinance && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <button
                                        type="button"
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                                            isFinanceActive
                                                ? 'bg-card text-foreground shadow-xs ring-1 ring-border/50 font-semibold'
                                                : 'text-muted-foreground hover:text-foreground'
                                        )}
                                    >
                                        <span>Keuangan</span>
                                        <ChevronDown className="size-3 opacity-60" />
                                    </button>
                                }
                            />
                            <DropdownMenuContent align="center" className="w-52 rounded-xl p-1.5">
                                {canFinanceDash && (
                                    <DropdownMenuItem render={<Link href="/finance" />}>
                                        <BarChart3 className="size-4 mr-2 text-primary" />
                                        <span>Dashboard Keuangan</span>
                                    </DropdownMenuItem>
                                )}
                                {canManageFinance && (
                                    <DropdownMenuItem render={<Link href="/finance/dues" />}>
                                        <Wallet className="size-4 mr-2 text-primary" />
                                        <span>Input Uang Kas</span>
                                    </DropdownMenuItem>
                                )}
                                {canFinanceTx && (
                                    <DropdownMenuItem render={<Link href="/finance/transactions" />}>
                                        <ReceiptText className="size-4 mr-2 text-muted-foreground" />
                                        <span>Log Transaksi</span>
                                    </DropdownMenuItem>
                                )}
                                {canFinanceLedger && (
                                    <DropdownMenuItem render={<Link href="/finance/ledger" />}>
                                        <BookOpen className="size-4 mr-2 text-muted-foreground" />
                                        <span>Buku Besar Umum</span>
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    {/* Admin Tab (Admin Only) */}
                    {isAdmin && (
                        <Link
                            href="/admin"
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-medium transition-all',
                                isAdminActive
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/50 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            Administrasi
                        </Link>
                    )}
                </nav>

                {/* 3. Right: Utility Controls & User Profile Dropdown */}
                <div className="flex items-center gap-2.5">
                    {/* Semester Pill Indicator */}
                    <div className="hidden xl:flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/40 px-3 py-1 font-mono text-[11px] text-muted-foreground">
                        <Calendar className="size-3 text-primary" />
                        <span>Ganjil 2026/2027</span>
                    </div>

                    <ThemeToggle />

                    {/* Profile Dropdown */}
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <button
                                    type="button"
                                    className="flex items-center gap-2 rounded-full border border-border/60 bg-card p-1 pr-2.5 shadow-2xs hover:border-primary/50 transition-colors"
                                >
                                    <div className="flex size-7 items-center justify-center rounded-full bg-linear-to-tr from-primary to-primary/80 font-mono text-xs font-bold text-primary-foreground">
                                        {initials}
                                    </div>
                                    <span className="hidden md:block max-w-[120px] truncate text-xs font-medium text-foreground">
                                        {user.fullName}
                                    </span>
                                    <ChevronDown className="size-3 text-muted-foreground" />
                                </button>
                            }
                        />
                        <DropdownMenuContent align="end" className="w-56 rounded-xl p-2 shadow-lg">
                            <DropdownMenuGroup>
                                <DropdownMenuLabel className="p-2">
                                    <p className="font-semibold text-foreground text-xs leading-none truncate">
                                        {user.fullName}
                                    </p>
                                    <p className="font-mono text-[11px] text-muted-foreground mt-1 truncate">
                                        {user.barcodeId} &bull; {user.email}
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-1">
                                        {user.roles.map((r) => (
                                            <Badge
                                                key={r}
                                                variant="secondary"
                                                className="font-mono text-[9px] py-0"
                                            >
                                                {r}
                                            </Badge>
                                        ))}
                                    </div>
                                </DropdownMenuLabel>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem render={<Link href="/profile" />}>
                                <UserCog className="size-4 mr-2 text-muted-foreground" />
                                <span>Profil &amp; Keamanan</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<Link href="/dashboard" />}>
                                <IdCard className="size-4 mr-2 text-muted-foreground" />
                                <span>Kartu Anggota</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <form action={logoutAction} className="w-full">
                                <button
                                    type="submit"
                                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-destructive hover:bg-destructive/10 transition-colors"
                                >
                                    <LogOut className="size-3.5" />
                                    <span>Keluar Sesi</span>
                                </button>
                            </form>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </header>
    );
}
