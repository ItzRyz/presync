import Link from 'next/link';
import {
    ArrowUpRight,
    Building2,
    CalendarDays,
    Settings2,
    Shield,
    Users,
    Wallet,
} from 'lucide-react';
import { getAdminOverviewStats } from '@/lib/db/queries';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const instant = false;

export default async function AdminOverviewPage() {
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

                {/* Right Column (5/12): Quick CRUD Modules */}
                <div className="grid gap-6 lg:col-span-5">
                    <Card className="glass-card">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-semibold">
                                Modul CRUD Administrasi
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Akses langsung ke panel pengelolaan data master & audit operasional.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-3">
                            <Link
                                href="/admin/users"
                                className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-3.5 transition-all hover:border-primary/50 hover:bg-primary/5"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <Users className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            CRUD Pengguna & Bulk Import
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Tambah, edit, hapus, reset password, & import Excel
                                        </p>
                                    </div>
                                </div>
                                <ArrowUpRight className="size-4 text-muted-foreground" />
                            </Link>

                            <Link
                                href="/admin/roles"
                                className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-3.5 transition-all hover:border-primary/50 hover:bg-primary/5"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <Shield className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            CRUD Master Roles (RBAC)
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Buat & kelola hak akses role custom sistem
                                        </p>
                                    </div>
                                </div>
                                <ArrowUpRight className="size-4 text-muted-foreground" />
                            </Link>

                            <Link
                                href="/admin/divisions"
                                className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-3.5 transition-all hover:border-primary/50 hover:bg-primary/5"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <Building2 className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            CRUD Master Divisi
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Kelola kode, prefix barcode, & deskripsi divisi
                                        </p>
                                    </div>
                                </div>
                                <ArrowUpRight className="size-4 text-muted-foreground" />
                            </Link>

                            <Link
                                href="/admin/operations"
                                className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 p-3.5 transition-all hover:border-primary/50 hover:bg-primary/5"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                        <Settings2 className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            Kontrol Kelas, Presensi & Kas
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            Hapus kelas/sesi, koreksi presensi & rekalkulasi kas
                                        </p>
                                    </div>
                                </div>
                                <ArrowUpRight className="size-4 text-muted-foreground" />
                            </Link>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}

