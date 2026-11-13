'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    RadialBar,
    RadialBarChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import {
    ArrowDownRight,
    ArrowUpRight,
    BookOpen,
    PlusCircle,
    ReceiptText,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import type { FinanceDashboardTransaction } from '@/lib/db/queries/finance';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ExportCsvButton } from '@/components/ui/export-csv-button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

type PeriodOption = '1M' | '3M' | '6M' | '1Y' | 'ALL';
type CategoryFilter = 'ALL' | 'IN' | 'OUT';

interface FinanceDashboardClientProps {
    currentBalance: number;
    totalActiveMembers: number;
    transactions: FinanceDashboardTransaction[];
    canManageFinance: boolean;
    referenceDateIso: string;
}

const PERIOD_OPTIONS: { value: PeriodOption; label: string; months: number | null }[] = [
    { value: '1M', label: '1 Bulan', months: 1 },
    { value: '3M', label: '3 Bulan', months: 3 },
    { value: '6M', label: '6 Bulan', months: 6 },
    { value: '1Y', label: '1 Tahun', months: 12 },
    { value: 'ALL', label: 'Semua', months: null },
];

const CATEGORY_COLORS = [
    '#6d5ae6', // Iris primary
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#3b82f6', // Sky/Blue
    '#ec4899', // Rose/Pink
    '#8b5cf6', // Violet
    '#14b8a6', // Teal
];

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatCompactRupiah = (value: number) => {
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`;
    if (abs >= 1_000) return `${Math.round(value / 1_000)}rb`;
    return String(value);
};

const formatMonthLabel = (monthKey: string) => {
    const [year, month] = monthKey.split('-').map(Number);
    const d = new Date(Date.UTC(year, (month || 1) - 1, 1));
    return new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(d);
};

const formatDateShort = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));

export function FinanceDashboardClient({
    currentBalance,
    totalActiveMembers,
    transactions,
    canManageFinance,
    referenceDateIso,
}: FinanceDashboardClientProps) {
    const [mounted, setMounted] = useState(false);
    const [period, setPeriod] = useState<PeriodOption>('6M');
    const [catFilter, setCatFilter] = useState<CategoryFilter>('ALL');

    useEffect(() => {
        setMounted(true);
    }, []);

    const referenceDate = useMemo(() => new Date(referenceDateIso), [referenceDateIso]);

    // Filter transactions based on selected period
    const filteredTransactions = useMemo(() => {
        const option = PERIOD_OPTIONS.find((p) => p.value === period);
        if (!option || option.months === null) return transactions;

        const cutoff = new Date(referenceDate);
        cutoff.setMonth(cutoff.getMonth() - option.months);
        cutoff.setHours(0, 0, 0, 0);

        return transactions.filter((tx) => new Date(tx.transactionDate) >= cutoff);
    }, [transactions, period, referenceDate]);

    // KPI aggregations for selected period
    const kpi = useMemo(() => {
        let totalIn = 0;
        let totalOut = 0;
        let inCount = 0;
        let outCount = 0;

        for (const tx of filteredTransactions) {
            if (tx.type === 'IN') {
                totalIn += tx.amount;
                inCount += 1;
            } else {
                totalOut += tx.amount;
                outCount += 1;
            }
        }

        return {
            totalIn,
            totalOut,
            netCashflow: totalIn - totalOut,
            inCount,
            outCount,
            txCount: filteredTransactions.length,
        };
    }, [filteredTransactions]);

    // Monthly series for Cashflow Bar Chart & Table
    const monthlySeries = useMemo(() => {
        const map = new Map<
            string,
            {
                monthKey: string;
                label: string;
                totalIn: number;
                totalOut: number;
                netChange: number;
                closingBalance: number;
                txCount: number;
            }
        >();

        for (const tx of filteredTransactions) {
            const d = new Date(tx.transactionDate);
            const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const entry = map.get(monthKey) ?? {
                monthKey,
                label: formatMonthLabel(monthKey),
                totalIn: 0,
                totalOut: 0,
                netChange: 0,
                closingBalance: tx.balanceAfter,
                txCount: 0,
            };

            if (tx.type === 'IN') {
                entry.totalIn += tx.amount;
                entry.netChange += tx.amount;
            } else {
                entry.totalOut += tx.amount;
                entry.netChange -= tx.amount;
            }
            entry.closingBalance = tx.balanceAfter;
            entry.txCount += 1;
            map.set(monthKey, entry);
        }

        return Array.from(map.values());
    }, [filteredTransactions]);

    // Balance timeline for AreaChart
    const balanceTimeline = useMemo(() => {
        return filteredTransactions.map((tx) => ({
            date: formatDateShort(tx.transactionDate),
            balance: tx.balanceAfter,
            description: tx.description,
            type: tx.type,
            amount: tx.amount,
        }));
    }, [filteredTransactions]);

    // Category breakdown for PieChart
    const categoryBreakdown = useMemo(() => {
        const map = new Map<string, { name: string; value: number; count: number }>();
        for (const tx of filteredTransactions) {
            if (catFilter !== 'ALL' && tx.type !== catFilter) continue;
            const key = tx.category || 'Lainnya';
            const prev = map.get(key) ?? { name: key, value: 0, count: 0 };
            prev.value += tx.amount;
            prev.count += 1;
            map.set(key, prev);
        }

        const total = Array.from(map.values()).reduce((sum, item) => sum + item.value, 0);
        return Array.from(map.values())
            .sort((a, b) => b.value - a.value)
            .map((item, idx) => ({
                ...item,
                percent: total > 0 ? Math.round((item.value / total) * 100) : 0,
                color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
            }));
    }, [filteredTransactions, catFilter]);

    // Current month member dues compliance gauge
    const duesCompliance = useMemo(() => {
        const refYear = referenceDate.getFullYear();
        const refMonth = referenceDate.getMonth();
        const paidMemberIds = new Set<string>();

        for (const tx of transactions) {
            if (tx.type !== 'IN' || !tx.memberId) continue;
            const d = new Date(tx.transactionDate);
            if (d.getFullYear() === refYear && d.getMonth() === refMonth) {
                paidMemberIds.add(tx.memberId);
            }
        }

        const paidCount = paidMemberIds.size;
        const pct = totalActiveMembers > 0 ? Math.min(100, Math.round((paidCount / totalActiveMembers) * 100)) : 0;

        return {
            paidCount,
            totalActiveMembers,
            pct,
            chartData: [{ name: 'Iuran', value: pct, fill: '#6d5ae6' }],
        };
    }, [transactions, totalActiveMembers, referenceDate]);

    const recentTransactions = useMemo(
        () => [...filteredTransactions].reverse().slice(0, 6),
        [filteredTransactions]
    );

    const monthlyCsvHeaders = [
        'Periode',
        'Jumlah Transaksi',
        'Total Masuk (Rp)',
        'Total Keluar (Rp)',
        'Selisih Bersih (Rp)',
        'Saldo Penutup (Rp)',
    ];
    const monthlyCsvRows = [...monthlySeries]
        .reverse()
        .map((m) => [m.monthKey, m.txCount, m.totalIn, m.totalOut, m.netChange, m.closingBalance]);

    return (
        <div className="grid gap-6">
            {/* Header & Controls */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Ringkasan Keuangan
                    </div>
                    <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        Dashboard Keuangan &amp; Arus Kas
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Visualisasi pemasukan, pengeluaran, tren saldo berjalan, dan kepatuhan iuran anggota ISC.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Period Selector Pills */}
                    <div className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 p-1">
                        {PERIOD_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setPeriod(opt.value)}
                                className={cn(
                                    'rounded-full px-3 py-1 text-xs font-medium transition-all',
                                    period === opt.value
                                        ? 'bg-card text-foreground shadow-xs ring-1 ring-border/60 font-semibold'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <ExportCsvButton
                        filename={`rekap-keuangan-isc-${referenceDateIso.slice(0, 10)}`}
                        headers={monthlyCsvHeaders}
                        rows={monthlyCsvRows}
                        label="Ekspor CSV Bulanan"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                    />

                    {canManageFinance && (
                        <Button render={<Link href="/finance/dues" />} size="sm" className="gap-1.5 rounded-full">
                            <PlusCircle className="size-3.5" />
                            Input Uang Kas
                        </Button>
                    )}
                </div>
            </div>

            {/* 4 Executive KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Wallet className="size-4" />
                        </div>
                        <Badge variant="secondary" className="font-mono text-[10px]">
                            Realtime
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-foreground">{formatRupiah(currentBalance)}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Saldo Kas Saat Ini</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <ArrowUpRight className="size-4" />
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px]">
                            {kpi.inCount} transaksi
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatRupiah(kpi.totalIn)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Pemasukan ({period})</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <ArrowDownRight className="size-4" />
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px]">
                            {kpi.outCount} transaksi
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                            -{formatRupiah(kpi.totalOut)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Pengeluaran ({period})</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <TrendingUp className="size-4" />
                        </div>
                        <Badge
                            variant={kpi.netCashflow >= 0 ? 'default' : 'destructive'}
                            className="font-mono text-[10px]"
                        >
                            {kpi.netCashflow >= 0 ? 'Surplus' : 'Defisit'}
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p
                            className={cn(
                                'font-mono text-2xl font-bold',
                                kpi.netCashflow >= 0
                                    ? 'text-foreground'
                                    : 'text-rose-600 dark:text-rose-400'
                            )}
                        >
                            {kpi.netCashflow >= 0 ? '+' : ''}
                            {formatRupiah(kpi.netCashflow)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Selisih Bersih ({period})</p>
                    </div>
                </Card>
            </div>

            {/* Row 1 Charts: Cashflow Bar Chart + Balance Trend Area Chart */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* Cashflow Grouped Bar Chart */}
                <Card className="glass-card p-6">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="font-heading text-base font-semibold text-foreground">
                                Arus Kas Bulanan (IN vs OUT)
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Perbandingan total pemasukan dan pengeluaran per bulan
                            </p>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-emerald-500" />
                                Masuk
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-rose-500" />
                                Keluar
                            </span>
                        </div>
                    </div>

                    <div className="h-72 w-full">
                        {!mounted ? (
                            <div className="h-full w-full animate-pulse rounded-xl bg-muted/30" />
                        ) : monthlySeries.length === 0 ? (
                            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                                Belum ada transaksi pada rentang periode ini.
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fontSize: 11, fill: 'currentColor' }}
                                        className="text-muted-foreground"
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tickFormatter={formatCompactRupiah}
                                        tick={{ fontSize: 11, fill: 'currentColor' }}
                                        className="text-muted-foreground"
                                        axisLine={false}
                                        tickLine={false}
                                        width={48}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(109, 90, 230, 0.08)' }}
                                        contentStyle={{
                                            borderRadius: '12px',
                                            border: '1px solid rgba(148, 163, 184, 0.25)',
                                            backgroundColor: 'var(--card)',
                                            color: 'var(--foreground)',
                                            fontSize: '12px',
                                        }}
                                        formatter={(val, name) => [
                                            formatRupiah(Number(val ?? 0)),
                                            name === 'totalIn' ? 'Pemasukan' : 'Pengeluaran',
                                        ]}
                                    />
                                    <Bar dataKey="totalIn" name="totalIn" fill="#10b981" radius={[6, 6, 0, 0]} />
                                    <Bar dataKey="totalOut" name="totalOut" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>

                {/* Balance Trend Area Chart */}
                <Card className="glass-card p-6">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="font-heading text-base font-semibold text-foreground">
                                Tren Saldo Kas Berjalan
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Perkembangan saldo akhir setiap mutasi transaksi tercatat
                            </p>
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px]">
                            {balanceTimeline.length} titik mutasi
                        </Badge>
                    </div>

                    <div className="h-72 w-full">
                        {!mounted ? (
                            <div className="h-full w-full animate-pulse rounded-xl bg-muted/30" />
                        ) : balanceTimeline.length === 0 ? (
                            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                                Belum ada mutasi saldo pada periode ini.
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={balanceTimeline} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="irisBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6d5ae6" stopOpacity={0.38} />
                                            <stop offset="95%" stopColor="#6d5ae6" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fontSize: 11, fill: 'currentColor' }}
                                        className="text-muted-foreground"
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tickFormatter={formatCompactRupiah}
                                        tick={{ fontSize: 11, fill: 'currentColor' }}
                                        className="text-muted-foreground"
                                        axisLine={false}
                                        tickLine={false}
                                        width={48}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: '12px',
                                            border: '1px solid rgba(148, 163, 184, 0.25)',
                                            backgroundColor: 'var(--card)',
                                            color: 'var(--foreground)',
                                            fontSize: '12px',
                                        }}
                                        formatter={(val) => [formatRupiah(Number(val ?? 0)), 'Saldo Akhir']}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="balance"
                                        stroke="#6d5ae6"
                                        strokeWidth={2.5}
                                        fill="url(#irisBalanceGrad)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </Card>
            </div>

            {/* Row 2 Charts: Category Breakdown Donut + Dues Compliance Radial Gauge */}
            <div className="grid gap-6 lg:grid-cols-3">
                {/* Category Breakdown Donut */}
                <Card className="glass-card p-6 lg:col-span-2">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="font-heading text-base font-semibold text-foreground">
                                Komposisi Kategori Transaksi
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Distribusi nominal transaksi berdasarkan kategori
                            </p>
                        </div>
                        <div className="inline-flex w-fit items-center rounded-full border border-border/60 bg-muted/40 p-1">
                            {(['ALL', 'IN', 'OUT'] as CategoryFilter[]).map((mode) => (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => setCatFilter(mode)}
                                    className={cn(
                                        'rounded-full px-3 py-1 text-[11px] font-medium transition-all',
                                        catFilter === mode
                                            ? 'bg-card text-foreground shadow-xs ring-1 ring-border/60 font-semibold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    {mode === 'ALL' ? 'Semua' : mode === 'IN' ? 'Pemasukan' : 'Pengeluaran'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {categoryBreakdown.length === 0 ? (
                        <div className="flex h-56 items-center justify-center text-xs text-muted-foreground">
                            Tidak ada data kategori untuk filter ini.
                        </div>
                    ) : (
                        <div className="grid items-center gap-6 md:grid-cols-2">
                            <div className="h-56 w-full">
                                {!mounted ? (
                                    <div className="h-full w-full animate-pulse rounded-xl bg-muted/30" />
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={categoryBreakdown}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius={56}
                                                outerRadius={86}
                                                paddingAngle={3}
                                            >
                                                {categoryBreakdown.map((entry) => (
                                                    <Cell key={entry.name} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                contentStyle={{
                                                    borderRadius: '12px',
                                                    border: '1px solid rgba(148, 163, 184, 0.25)',
                                                    backgroundColor: 'var(--card)',
                                                    color: 'var(--foreground)',
                                                    fontSize: '12px',
                                                }}
                                                formatter={(val) => formatRupiah(Number(val ?? 0))}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                )}
                            </div>

                            <div className="grid gap-2.5">
                                {categoryBreakdown.map((item) => (
                                    <div
                                        key={item.name}
                                        className="flex items-center justify-between rounded-xl border border-border/50 bg-background/40 px-3.5 py-2"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span
                                                className="size-2.5 shrink-0 rounded-full"
                                                style={{ backgroundColor: item.color }}
                                            />
                                            <span className="truncate text-xs font-medium text-foreground">
                                                {item.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-mono text-xs font-semibold text-foreground">
                                                {formatRupiah(item.value)}
                                            </span>
                                            <Badge variant="secondary" className="font-mono text-[10px]">
                                                {item.percent}%
                                            </Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>

                {/* Dues Compliance Radial Gauge */}
                <Card className="glass-card flex flex-col justify-between p-6">
                    <div>
                        <div className="flex items-center justify-between">
                            <h2 className="font-heading text-base font-semibold text-foreground">
                                Kepatuhan Iuran Bulan Ini
                            </h2>
                            <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <Users className="size-4" />
                            </div>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Anggota aktif yang sudah menyetor kas bulan berjalan
                        </p>
                    </div>

                    <div className="relative my-2 h-48 w-full">
                        {!mounted ? (
                            <div className="h-full w-full animate-pulse rounded-xl bg-muted/30" />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <RadialBarChart
                                    innerRadius="72%"
                                    outerRadius="100%"
                                    data={duesCompliance.chartData}
                                    startAngle={210}
                                    endAngle={-30}
                                >
                                    <RadialBar
                                        background={{ fill: 'rgba(148, 163, 184, 0.18)' }}
                                        dataKey="value"
                                        cornerRadius={12}
                                    />
                                </RadialBarChart>
                            </ResponsiveContainer>
                        )}
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-3">
                            <span className="font-mono text-3xl font-bold text-foreground">
                                {duesCompliance.pct}%
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                                {duesCompliance.paidCount} / {duesCompliance.totalActiveMembers} anggota
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-border/50 pt-3 text-xs text-muted-foreground">
                        <span>Target Bulanan</span>
                        <span className="font-mono font-semibold text-foreground">100% Anggota Aktif</span>
                    </div>
                </Card>
            </div>

            {/* Row 3: Monthly Recap Table + Recent Transactions */}
            <div className="grid gap-6 lg:grid-cols-2">
                <Card className="glass-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <BookOpen className="size-4 text-primary" />
                            <h2 className="font-heading text-sm font-semibold text-foreground">
                                Rekapitulasi Bulanan ({monthlySeries.length})
                            </h2>
                        </div>
                        <Link
                            href="/finance/ledger"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                            Buku Besar <ArrowUpRight className="size-3.5" />
                        </Link>
                    </div>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-border/50 hover:bg-transparent">
                                    <TableHead>Bulan</TableHead>
                                    <TableHead className="text-right">Masuk</TableHead>
                                    <TableHead className="text-right">Keluar</TableHead>
                                    <TableHead className="text-right">Selisih</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {monthlySeries.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center text-xs text-muted-foreground">
                                            Belum ada data rekap bulanan.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    [...monthlySeries].reverse().map((row) => (
                                        <TableRow key={row.monthKey} className="border-border/40">
                                            <TableCell className="font-medium text-foreground">
                                                {row.label}
                                                <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                                                    ({row.txCount} tx)
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                                                +{formatRupiah(row.totalIn)}
                                            </TableCell>
                                            <TableCell className="text-right font-mono text-xs text-rose-600 dark:text-rose-400">
                                                -{formatRupiah(row.totalOut)}
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'text-right font-mono text-xs font-semibold',
                                                    row.netChange >= 0
                                                        ? 'text-foreground'
                                                        : 'text-rose-600 dark:text-rose-400'
                                                )}
                                            >
                                                {row.netChange >= 0 ? '+' : ''}
                                                {formatRupiah(row.netChange)}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </Card>

                <Card className="glass-card overflow-hidden p-0">
                    <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <ReceiptText className="size-4 text-primary" />
                            <h2 className="font-heading text-sm font-semibold text-foreground">
                                Aktivitas Transaksi Terbaru
                            </h2>
                        </div>
                        <Link
                            href="/finance/transactions"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                            Semua Log <ArrowUpRight className="size-3.5" />
                        </Link>
                    </div>
                    <div className="divide-y divide-border/40">
                        {recentTransactions.length === 0 ? (
                            <div className="flex h-28 items-center justify-center text-xs text-muted-foreground">
                                Belum ada transaksi pada periode ini.
                            </div>
                        ) : (
                            recentTransactions.map((tx) => (
                                <div
                                    key={tx.id}
                                    className="flex items-center justify-between gap-3 px-5 py-3"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <Badge
                                                variant={tx.type === 'IN' ? 'default' : 'destructive'}
                                                className="font-mono text-[10px]"
                                            >
                                                {tx.type}
                                            </Badge>
                                            <span className="truncate text-xs font-semibold text-foreground">
                                                {tx.category}
                                            </span>
                                        </div>
                                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                            {tx.description}
                                            {tx.memberName ? ` · ${tx.memberName}` : ''}
                                        </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p
                                            className={cn(
                                                'font-mono text-xs font-semibold',
                                                tx.type === 'IN'
                                                    ? 'text-emerald-600 dark:text-emerald-400'
                                                    : 'text-rose-600 dark:text-rose-400'
                                            )}
                                        >
                                            {tx.type === 'IN' ? '+' : '-'}
                                            {formatRupiah(tx.amount)}
                                        </p>
                                        <p className="font-mono text-[10px] text-muted-foreground">
                                            {formatDateShort(tx.transactionDate)}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}

