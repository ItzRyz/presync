import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
    ArrowUpRight,
    CalendarDays,
    CheckCircle2,
    Clock,
    History,
    Layers,
    ScanLine,
    TrendingDown,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import {
    getGeneralLedgerSummary,
    listClassesWithDivision,
    listRecentAttendanceHistory,
} from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ATTENDANCE_STATUS_LABELS } from '@/lib/validation/attendance.schema';
import { MemberCard } from '@/components/attendance/member-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const instant = false;

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
});

export default async function DashboardPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canScan = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const canManageCash = hasAnyRole(user.roles, ['ADMIN', 'TREASURER']);

    const [ledgerSummary, recentAttendances, activeClasses] = await Promise.all([
        getGeneralLedgerSummary(),
        listRecentAttendanceHistory(),
        listClassesWithDivision(),
    ]);

    const { currentBalance, totalIn, totalOut, recentEntries } = ledgerSummary;

    const presentCount = recentAttendances.filter((a) => a.status === 'PRESENT').length;
    const attendanceRate =
        recentAttendances.length > 0
            ? Math.round((presentCount / recentAttendances.length) * 100)
            : 100;

    const latestScans = recentAttendances.slice(0, 5);

    return (
        <div className="grid gap-6">
            {/* Hero Welcome Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-linear-to-r from-primary/10 via-card to-card p-6 shadow-2xs">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                                Sistem Presync ISC Aktif
                            </span>
                        </div>
                        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                            Selamat Datang, {user.fullName}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {user.division?.name ?? 'Anggota Umum'} &bull; Hak Akses: {user.roles.join(', ')}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {canScan && (
                            <Button size="sm" render={<Link href="/attendance/scan" />}>
                                <ScanLine className="size-4" />
                                Buka Scanner
                            </Button>
                        )}
                        {canManageCash && (
                            <Button size="sm" variant="outline" render={<Link href="/finance/dues" />}>
                                <Wallet className="size-4 text-primary" />
                                Catat Iuran
                            </Button>
                        )}
                        <Button size="sm" variant="ghost" render={<Link href="/classes" />}>
                            Lihat Jadwal
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Aggregated Real-time KPI Metric Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Saldo Kas Bersih */}
                <Card className="border-border/80 bg-card/80">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Saldo Kas Bersih
                        </CardTitle>
                        <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
                            <Wallet className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            Rp {currentBalance.toLocaleString('id-ID')}
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center text-success">
                                <TrendingUp className="size-3 mr-0.5" />+{totalIn.toLocaleString('id-ID')}
                            </span>
                            <span className="text-muted-foreground/60">&bull;</span>
                            <span className="text-destructive">-{totalOut.toLocaleString('id-ID')}</span>
                        </p>
                    </CardContent>
                </Card>

                {/* Rasio Kehadiran */}
                <Card className="border-border/80 bg-card/80">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Tingkat Presensi Hadir
                        </CardTitle>
                        <div className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            {attendanceRate}%
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {presentCount} dari {recentAttendances.length} sesi pertemuan tercatat
                        </p>
                    </CardContent>
                </Card>

                {/* Kelas Aktif */}
                <Card className="border-border/80 bg-card/80">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Kelas Terdaftar
                        </CardTitle>
                        <div className="rounded-lg bg-accent/70 p-1.5 text-accent-foreground">
                            <Layers className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            {activeClasses.length} Kelas
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Lintas divisi ISC semester ini
                        </p>
                    </CardContent>
                </Card>

                {/* Total Transaksi Kas */}
                <Card className="border-border/80 bg-card/80">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-medium text-muted-foreground">
                            Mutasi Kas Tercatat
                        </CardTitle>
                        <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
                            <History className="size-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            {recentEntries.length} Mutasi
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Tercatat di General Ledger
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Member Card & Quick Access Grid */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                    <h2 className="mb-3 font-heading text-sm font-semibold tracking-tight text-muted-foreground uppercase">
                        Kartu Anggota Digital
                    </h2>
                    <MemberCard
                        fullName={user.fullName}
                        email={user.email}
                        barcodeId={user.barcodeId}
                        divisionName={user.division?.name ?? null}
                        roles={user.roles}
                    />
                </div>

                <div className="grid gap-6 lg:col-span-7">
                    {/* Live Recent Attendance Stream */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-sm">Aktivitas Presensi Terakhir</CardTitle>
                                <CardDescription className="text-xs">
                                    Catatan kehadiran terkini pada sesi kelas ISC.
                                </CardDescription>
                            </div>
                            <Button variant="ghost" size="xs" render={<Link href="/attendance/history" />}>
                                Riwayat
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {latestScans.length === 0 ? (
                                <p className="py-6 text-center text-xs text-muted-foreground">
                                    Belum ada aktivitas presensi terbaru.
                                </p>
                            ) : (
                                <ul className="divide-y divide-border/60">
                                    {latestScans.map((scan) => (
                                        <li key={scan.id} className="flex items-center justify-between py-2.5 text-xs">
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary font-mono text-[10px] font-bold">
                                                    {scan.user.fullName.slice(0, 2).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-foreground">{scan.user.fullName}</p>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        {scan.session.class.name} &bull; {scan.session.topic}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 text-right">
                                                <Badge
                                                    variant={scan.status === 'PRESENT' ? 'default' : 'outline'}
                                                    className="text-[10px]"
                                                >
                                                    {ATTENDANCE_STATUS_LABELS[scan.status] ?? scan.status}
                                                </Badge>
                                                <span className="font-mono text-[11px] text-muted-foreground flex items-center gap-1">
                                                    <Clock className="size-3" />
                                                    {timeFormatter.format(new Date(scan.scannedAt))}
                                                </span>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    {/* Module Shortcuts Card */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm">Pintasan Navigasi Cepat</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-2.5 sm:grid-cols-2">
                            <Button
                                variant="outline"
                                size="lg"
                                className="justify-start gap-2"
                                render={<Link href="/classes" />}
                            >
                                <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                                Jadwal Pertemuan Kelas
                            </Button>

                            <Button
                                variant="outline"
                                size="lg"
                                className="justify-start gap-2"
                                render={<Link href="/attendance/history" />}
                            >
                                <History className="size-4 text-primary" aria-hidden="true" />
                                Rekap Absensi Anggota
                            </Button>

                            <Button
                                variant="outline"
                                size="lg"
                                className="justify-start gap-2"
                                render={<Link href="/finance/ledger" />}
                            >
                                <Wallet className="size-4 text-primary" aria-hidden="true" />
                                Buku Kas Umum
                            </Button>

                            {canScan && (
                                <Button
                                    variant="default"
                                    size="lg"
                                    className="justify-start gap-2"
                                    render={<Link href="/attendance/scan" />}
                                >
                                    <ScanLine className="size-4" aria-hidden="true" />
                                    Scan QR & Barcode
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
