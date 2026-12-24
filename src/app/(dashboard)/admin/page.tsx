import Link from 'next/link';
import {
    ArrowUpRight,
    CalendarDays,
    KeyRound,
    Shield,
    Users,
    Wallet,
} from 'lucide-react';
import { getAdminOverviewStats } from '@/lib/db/queries';
import { requireMenuAccess } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const instant = false;

export default async function AdminOverviewPage() {
    await requireMenuAccess('admin.console');
    const stats = await getAdminOverviewStats();

    const maxMembersInDivision = Math.max(
        1,
        ...stats.divisionDistribution.map((d) => d.memberCount)
    );

    return (
        <div className="grid gap-6">
            {/* 4 Executive Admin KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="glass-card p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Users className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full"
                            render={<Link href="/admin/users" />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {stats.usersTotal}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Total Pengguna ({stats.usersActive} aktif)
                        </p>
                    </div>
                </Card>

                <Card className="glass-card p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Shield className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full"
                            render={<Link href="/admin/roles" />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {stats.rolesTotal} Roles
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {stats.divisionsTotal} Divisi Terdaftar
                        </p>
                    </div>
                </Card>

                <Card className="glass-card p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CalendarDays className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full"
                            render={<Link href="/admin/operations" />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {stats.classesTotal} Kelas
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {stats.sessionsTotal} Sesi ({stats.sessionsOpen} terbuka)
                        </p>
                    </div>
                </Card>

                <Card className="glass-card p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Wallet className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full"
                            render={<Link href="/admin/operations" />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            Rp {stats.cashBalance.toLocaleString('id-ID')}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Saldo Kas ({stats.cashTxTotal} transaksi)
                        </p>
                    </div>
                </Card>
            </div>

            {/* 2-Column Main Admin Grid */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
                {/* Left Column (7/12): Division Distribution + Recent Users */}
                <div className="grid gap-6 lg:col-span-7">
                    <Card className="glass-card">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-sm font-semibold">
                                    Distribusi Anggota per Divisi
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Sebaran keanggotaan aktif berdasarkan divisi & prefix barcode.
                                </CardDescription>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                render={<Link href="/admin/divisions" />}
                            >
                                Kelola Divisi
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            {stats.divisionDistribution.map((d) => {
                                const pct = Math.round((d.memberCount / maxMembersInDivision) * 100);
                                return (
                                    <div key={d.id} className="grid gap-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                                    #{d.prefixCode}
                                                </span>
                                                <span className="font-medium text-foreground">
                                                    {d.name}
                                                </span>
                                            </div>
                                            <span className="font-mono font-semibold text-foreground">
                                                {d.memberCount} anggota
                                            </span>
                                        </div>
                                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-primary/15">
                                            <div
                                                style={{ width: `${Math.max(pct, 6)}%` }}
                                                className="h-full rounded-full bg-linear-to-r from-primary to-primary/80 transition-all duration-500"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>

                    <Card className="glass-card">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-sm font-semibold">
                                    Pengguna Terbaru Terdaftar
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    6 akun terakhir yang masuk atau diimport ke sistem.
                                </CardDescription>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                render={<Link href="/admin/users" />}
                            >
                                Lihat Semua
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="divide-y divide-border/60">
                                {stats.recentUsers.map((u) => (
                                    <div
                                        key={u.id}
                                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-bold text-primary">
                                                {u.fullName.slice(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-medium text-foreground truncate">
                                                    {u.fullName}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground truncate">
                                                    {u.email}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-mono text-[11px] text-muted-foreground hidden sm:inline">
                                                {u.barcodeId}
                                            </span>
                                            <Badge variant={u.isActive ? 'default' : 'outline'}>
                                                {u.isActive ? 'Aktif' : 'Nonaktif'}
                                            </Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column (5/12): RBAC Posture & Operational Pulse */}
                <div className="grid gap-6 lg:col-span-5">
                    <Card className="glass-card">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-sm font-semibold">
                                    Postur RBAC & Sebaran Role
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Distribusi pengguna & izin menu aktif per role.
                                </CardDescription>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                render={<Link href="/admin/permissions" />}
                            >
                                Kelola Akses
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl border border-border/60 bg-background/50 p-3">
                                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                        <KeyRound className="size-3.5 text-primary" />
                                        <span>Menu Aktif</span>
                                    </div>
                                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                                        {stats.menusActive}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            /{stats.menusTotal}
                                        </span>
                                    </p>
                                </div>
                                <div className="rounded-xl border border-border/60 bg-background/50 p-3">
                                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                        <Shield className="size-3.5 text-amber-500" />
                                        <span>User Override</span>
                                    </div>
                                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                                        {stats.userOverridesTotal}
                                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                                            khusus
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="divide-y divide-border/60">
                                {stats.roleDistribution.map((r) => (
                                    <div
                                        key={r.id}
                                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                                                    {r.code}
                                                </span>
                                                <span className="truncate font-medium text-foreground">
                                                    {r.name}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-muted-foreground">
                                            <span>{r.userCount} user</span>
                                            <span>·</span>
                                            <span>{r.menuCount} menu</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="glass-card">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-sm font-semibold">
                                    Denyut Operasional Terbaru
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Sesi kelas terkini & pergerakan kas terakhir.
                                </CardDescription>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                render={<Link href="/admin/operations" />}
                            >
                                Audit
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            <div className="grid gap-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Sesi Kelas
                                </p>
                                {stats.recentSessions.length === 0 ? (
                                    <p className="py-2 text-xs text-muted-foreground">
                                        Belum ada sesi kelas tercatat.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-border/60">
                                        {stats.recentSessions.map((s) => (
                                            <Link
                                                key={s.id}
                                                href={`/classes/${s.classId}`}
                                                className="flex items-center justify-between gap-2 py-2 text-xs transition-colors hover:text-primary"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {s.topic}
                                                    </p>
                                                    <p className="truncate text-[11px] text-muted-foreground">
                                                        {s.className} · {s.sessionDate}
                                                    </p>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-2">
                                                    <span className="font-mono text-[11px] text-muted-foreground">
                                                        {s.attendanceCount} hadir
                                                    </span>
                                                    <Badge variant={s.isOpen ? 'default' : 'outline'}>
                                                        {s.isOpen ? 'Terbuka' : 'Ditutup'}
                                                    </Badge>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-border/60 pt-3 grid gap-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Transaksi Kas Terakhir
                                </p>
                                {stats.recentCash.length === 0 ? (
                                    <p className="py-2 text-xs text-muted-foreground">
                                        Belum ada transaksi kas tercatat.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-border/60">
                                        {stats.recentCash.map((tx) => (
                                            <div
                                                key={tx.id}
                                                className="flex items-center justify-between gap-2 py-2 text-xs"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {tx.description}
                                                    </p>
                                                    <p className="truncate text-[11px] text-muted-foreground">
                                                        {tx.category}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`shrink-0 font-mono font-semibold ${
                                                        tx.type === 'IN'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600 dark:text-rose-400'
                                                    }`}
                                                >
                                                    {tx.type === 'IN' ? '+' : '-'}Rp{' '}
                                                    {tx.amount.toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}

