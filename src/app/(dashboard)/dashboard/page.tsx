import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import {
    ArrowUpRight,
    CalendarDays,
    CheckCircle2,
    Clock,
    CreditCard,
    IdCard,
    Layers,
    MoreVertical,
    ReceiptText,
    ScanLine,
    ShieldCheck,
    TrendingDown,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import {
    getDashboardMonthlyTrends,
    getGeneralLedgerSummary,
    listClassesWithDivision,
    listRecentAttendanceHistory,
} from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ATTENDANCE_STATUS_LABELS } from '@/lib/validation/attendance.schema';
import { greeting } from '@/lib/wib';
import { ActivityBarChart } from '@/components/dashboard/activity-bar-chart';
import { GaugeMetric } from '@/components/dashboard/gauge-metric';
import { MemberHome } from '@/components/dashboard/member-home';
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

export default async function DashboardPage({
    searchParams,
}: {
    searchParams: Promise<{ view?: string }>;
}) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canScan = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const canManageCash = hasAnyRole(user.roles, ['ADMIN', 'TREASURER']);

    const isStaff = canScan || canManageCash;
    if (!isStaff || (await searchParams).view === 'saya') {
        return <MemberHome user={user} isStaff={isStaff} />;
    }

    const [ledgerSummary, latestScans, activeClasses, activityTrends] = await Promise.all([
        getGeneralLedgerSummary(),
        canScan ? listRecentAttendanceHistory(5) : [],
        listClassesWithDivision(),
        getDashboardMonthlyTrends(12),
    ]);

    const { currentBalance, totalIn, totalOut, recentEntries } = ledgerSummary;

    const { attendance } = activityTrends;

    const firstName = user.fullName.split(' ')[0];

    return (
        <div className="grid gap-6">
            {/* 1. Header Greeting & Quick Actions */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        {greeting()}, {firstName}!
                    </h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        {user.division?.name ?? 'Informatics Study Club'} &bull; ID Anggota:{' '}
                        <span className="font-mono font-medium text-foreground">{user.barcodeId}</span>
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full gap-1.5 shadow-2xs"
                        render={<Link href="/dashboard?view=saya" />}
                    >
                        <IdCard className="size-4 text-primary" />
                        <span>Beranda saya</span>
                    </Button>
                    {canScan && (
                        <Button
                            size="sm"
                            className="rounded-full gap-1.5 shadow-xs"
                            render={<Link href="/attendance/scan" />}
                        >
                            <ScanLine className="size-4" />
                            <span>Scan Absensi</span>
                        </Button>
                    )}
                    {canManageCash && (
                        <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full gap-1.5 shadow-2xs"
                            render={<Link href="/finance/dues" />}
                        >
                            <Wallet className="size-4 text-primary" />
                            <span>Catat Iuran</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* 2. Top Row of 4 Pillowy Metric Cards (matching reference attachment) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Metric 1: Saldo Kas Utama */}
                <Card className="rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Wallet className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full text-muted-foreground hover:text-foreground"
                            render={<Link href={canManageCash ? '/finance/ledger' : '/finance'} />}
                        >
                            <MoreVertical className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            Rp {currentBalance.toLocaleString('id-ID')}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Saldo Kas Utama
                        </p>
                    </div>
                </Card>

                {/* Metric 2: Kelas Terdaftar */}
                <Card className="rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <CalendarDays className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full text-muted-foreground hover:text-foreground"
                            render={<Link href="/classes" />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            {activeClasses.length}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Kelas Terdaftar ISC
                        </p>
                    </div>
                </Card>

                {/* Metric 3: Tingkat Presensi */}
                <Card className="rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            {attendance.rate === null ? '–' : `${attendance.rate}%`}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Rasio Kehadiran Mahasiswa
                        </p>
                    </div>
                </Card>

                {/* Metric 4: Pengeluaran Kas */}
                <Card className="rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs p-5 transition-all hover:border-primary/40">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <CreditCard className="size-4" />
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-full text-muted-foreground hover:text-foreground"
                            render={<Link href={canManageCash ? '/finance/transactions' : '/finance'} />}
                        >
                            <ArrowUpRight className="size-3.5" />
                        </Button>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                            Rp {totalOut.toLocaleString('id-ID')}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Total Pengeluaran Kas
                        </p>
                    </div>
                </Card>
            </div>

            {/* 3. Main Dashboard Grid (2 Columns: 8/12 and 4/12) */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
                {/* Left Column (8 / 12) */}
                <div className="grid gap-6 lg:col-span-8">
                    {/* Activity Bar Chart (matching "Average Sales" in reference) */}
                    <ActivityBarChart
                        totalIn={totalIn}
                        totalOut={totalOut}
                        balance={currentBalance}
                        trends={activityTrends.months}
                        cashInMomPct={activityTrends.cashInMomPct}
                        cashOutMomPct={activityTrends.cashOutMomPct}
                    />

                    {/* Recent Activity Table (matching "Recent emails" in reference) */}
                    {canScan && (
                        <Card className="overflow-hidden rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs">
                            <CardHeader className="flex flex-row items-center justify-between pb-3">
                                <div>
                                    <CardTitle className="text-sm font-semibold tracking-tight">
                                        Aktivitas Presensi Terakhir
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Catatan kehadiran sesi kelas terkini mahasiswa ISC.
                                    </CardDescription>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 gap-1 rounded-full text-xs"
                                    render={<Link href="/attendance/history" />}
                                >
                                    <span>Lihat Semua</span>
                                    <ArrowUpRight className="size-3" />
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {latestScans.length === 0 ? (
                                    <p className="py-8 text-center text-xs text-muted-foreground">
                                        Belum ada aktivitas presensi terbaru.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-border/60">
                                        {latestScans.map((scan) => (
                                            <div
                                                key={scan.id}
                                                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between text-xs"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-linear-to-tr from-primary/20 to-primary/10 text-primary font-mono text-[11px] font-bold">
                                                        {scan.user.fullName.slice(0, 2).toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-foreground truncate">
                                                            {scan.user.fullName}
                                                        </p>
                                                        <p className="text-[11px] text-muted-foreground truncate">
                                                            {scan.session.class.name} &bull; {scan.session.topic}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2.5 sm:self-center">
                                                    <Badge
                                                        variant={
                                                            scan.status === 'PRESENT'
                                                                ? 'default'
                                                                : 'outline'
                                                        }
                                                        className="text-[10px] py-0.5"
                                                    >
                                                        {ATTENDANCE_STATUS_LABELS[scan.status] ??
                                                            scan.status}
                                                    </Badge>
                                                    <span className="font-mono text-[11px] text-muted-foreground flex items-center gap-1">
                                                        <Clock className="size-3" />
                                                        {timeFormatter.format(new Date(scan.scannedAt))}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* Right Column (4 / 12) */}
                <div className="grid gap-6 lg:col-span-4">
                    {/* Active Classes Summary Card */}
                    <Card className="rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs p-5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                                    Kelas Aktif ISC
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Jadwal kelas rutin &amp; akses presensi sesi
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 rounded-full px-2.5 text-xs gap-1"
                                render={<Link href="/classes" />}
                            >
                                <span>Semua</span>
                                <ArrowUpRight className="size-3" />
                            </Button>
                        </div>

                        <div className="mt-4 divide-y divide-border/60">
                            {activeClasses.filter((c) => c.isActive).length === 0 ? (
                                <p className="py-4 text-center text-xs text-muted-foreground">
                                    Belum ada kelas aktif terdaftar.
                                </p>
                            ) : (
                                activeClasses
                                    .filter((c) => c.isActive)
                                    .slice(0, 5)
                                    .map((cls) => (
                                        <Link
                                            key={cls.id}
                                            href={`/classes/${cls.id}`}
                                            className="flex items-center justify-between gap-2 py-2.5 text-xs transition-colors hover:text-primary"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-foreground">
                                                    {cls.name}
                                                </p>
                                                <p className="truncate text-[11px] text-muted-foreground">
                                                    {cls.division?.name ?? 'Umum'} &bull; {cls.startTime.slice(0, 5)}–{cls.endTime.slice(0, 5)}
                                                </p>
                                            </div>
                                            <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                                                {cls.dayOfWeek}
                                            </Badge>
                                        </Link>
                                    ))
                            )}
                        </div>
                    </Card>

                    {/* Success Rate / Semi-Circular Gauge (matching reference right bottom card) */}
                    <GaugeMetric
                        value={attendance.rate}
                        presentCount={attendance.present}
                        expectedCount={attendance.expected}
                    />
                </div>
            </div>
        </div>
    );
}
