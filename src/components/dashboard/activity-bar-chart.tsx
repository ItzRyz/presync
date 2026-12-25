'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Calendar, TrendingDown, TrendingUp } from 'lucide-react';
import type { MonthlyActivityTrend } from '@/lib/db/queries/dashboard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface ActivityBarChartProps {
    totalIn: number;
    totalOut: number;
    balance: number;
    trends: MonthlyActivityTrend[];
    cashInMomPct: number;
    cashOutMomPct: number;
}

const PERIOD_ITEMS = [
    { value: '6M', label: '6 Bulan Terakhir' },
    { value: '12M', label: '12 Bulan Terakhir' },
];

export function ActivityBarChart({
    totalIn,
    totalOut,
    trends,
    cashInMomPct,
    cashOutMomPct,
}: ActivityBarChartProps) {
    const [period, setPeriod] = useState<'6M' | '12M'>('6M');
    const [metricMode, setMetricMode] = useState<'cash' | 'attendance'>('cash');
    const latestKey = trends[trends.length - 1]?.key ?? '';
    const [selectedMonthKey, setSelectedMonthKey] = useState(latestKey);

    const visibleMonths = useMemo(() => {
        if (period === '6M') return trends.slice(-6);
        return trends;
    }, [trends, period]);

    const activeMonthKey = visibleMonths.some((m) => m.key === selectedMonthKey)
        ? selectedMonthKey
        : (visibleMonths[visibleMonths.length - 1]?.key ?? '');

    const maxCashIn = useMemo(
        () => Math.max(1, ...visibleMonths.map((m) => m.cashIn)),
        [visibleMonths]
    );

    const formatPctBadge = (pct: number) => `${pct >= 0 ? '+' : ''}${pct}%`;

    return (
        <Card className="overflow-hidden rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs">
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle className="text-base font-semibold tracking-tight text-foreground">
                        Tren Aktivitas Kas & Kehadiran
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                        Akumulasi mutasi keuangan kas dan tingkat presensi lintas bulan ISC.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {/* Mode Switcher */}
                    <div className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 p-0.5">
                        <button
                            type="button"
                            onClick={() => setMetricMode('cash')}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-medium transition-all',
                                metricMode === 'cash'
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            Kas Masuk
                        </button>
                        <button
                            type="button"
                            onClick={() => setMetricMode('attendance')}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-medium transition-all',
                                metricMode === 'attendance'
                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            Kehadiran
                        </button>
                    </div>

                    {/* Shadcn Select Period */}
                    <Select
                        value={period}
                        onValueChange={(val) => setPeriod(((val as string) || '6M') as '6M' | '12M')}
                        items={PERIOD_ITEMS}
                    >
                        <SelectTrigger
                            aria-label="Filter periode grafik"
                            className="h-8 gap-1.5 rounded-full px-3 text-xs font-normal"
                        >
                            <Calendar className="size-3 text-muted-foreground" />
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {PERIOD_ITEMS.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-full bg-muted/60 text-muted-foreground hover:text-foreground"
                        render={<Link href="/finance/transactions" />}
                    >
                        <ArrowUpRight className="size-3.5" />
                    </Button>
                </div>
            </CardHeader>

            <CardContent>
                {/* Metric Summary Bar */}
                <div className="flex flex-wrap items-baseline gap-6 border-b border-border/60 pb-5 pt-1">
                    <div>
                        <span className="block text-[11px] font-medium text-muted-foreground">
                            Total Kas Masuk
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xl font-bold text-foreground">
                                Rp {totalIn.toLocaleString('id-ID')}
                            </span>
                            <span
                                title="Perbandingan bulan berjalan terhadap bulan sebelumnya"
                                className={cn(
                                    'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                                    cashInMomPct >= 0
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                )}
                            >
                                {cashInMomPct >= 0 ? (
                                    <TrendingUp className="size-2.5" />
                                ) : (
                                    <TrendingDown className="size-2.5" />
                                )}
                                {formatPctBadge(cashInMomPct)} MoM
                            </span>
                        </div>
                    </div>

                    <div className="border-l border-border/60 pl-6">
                        <span className="block text-[11px] font-medium text-muted-foreground">
                            Total Kas Keluar
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xl font-bold text-foreground">
                                Rp {totalOut.toLocaleString('id-ID')}
                            </span>
                            <span
                                title="Perbandingan bulan berjalan terhadap bulan sebelumnya"
                                className={cn(
                                    'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                                    cashOutMomPct <= 0
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                )}
                            >
                                {cashOutMomPct >= 0 ? (
                                    <TrendingUp className="size-2.5" />
                                ) : (
                                    <TrendingDown className="size-2.5" />
                                )}
                                {formatPctBadge(cashOutMomPct)} MoM
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bars Canvas Container */}
                <div className="relative mt-6 pt-10">
                    <div className="flex h-44 items-end justify-between gap-2 px-1 sm:gap-3">
                        {visibleMonths.map((m, idx) => {
                            const isCurrent = m.key === activeMonthKey;
                            const isFirst = idx === 0;
                            const isLast = idx === visibleMonths.length - 1;
                            const heightPct =
                                metricMode === 'cash'
                                    ? m.cashIn > 0
                                        ? Math.max(12, Math.round((m.cashIn / maxCashIn) * 100))
                                        : 8
                                    : (m.attendanceRate ?? 0) > 0
                                      ? Math.max(12, m.attendanceRate ?? 0)
                                      : 8;

                            const hasData =
                                metricMode === 'cash' ? m.cashIn > 0 : m.presentCount > 0;

                            return (
                                <div
                                    key={m.key}
                                    onClick={() => setSelectedMonthKey(m.key)}
                                    className="group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end"
                                >
                                    {/* Highlighted Tooltip on Active Bar */}
                                    {isCurrent && (
                                        <div
                                            className={cn(
                                                'absolute -top-11 z-10 flex flex-col animate-in fade-in zoom-in-95 duration-200',
                                                isLast
                                                    ? 'right-0 items-end'
                                                    : isFirst
                                                      ? 'left-0 items-start'
                                                      : 'items-center'
                                            )}
                                        >
                                            <div className="whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1 text-[10px] font-medium text-background shadow-lg">
                                                <div className="flex items-center gap-1.5 font-mono">
                                                    <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                                                    <span>
                                                        Rp {m.cashIn.toLocaleString('id-ID')}
                                                    </span>
                                                    <span className="opacity-60">&bull;</span>
                                                    <span>
                                                        {m.attendanceRate === null
                                                            ? 'Belum ada presensi'
                                                            : `${m.attendanceRate}% (${m.presentCount} hadir)`}
                                                    </span>
                                                </div>
                                            </div>
                                            <div
                                                className={cn(
                                                    '-mt-0.5 size-1.5 rotate-45 bg-foreground',
                                                    isLast ? 'mr-3' : isFirst ? 'ml-3' : ''
                                                )}
                                            />
                                        </div>
                                    )}

                                    {/* Bar Element */}
                                    <div
                                        style={{ height: `${heightPct}%` }}
                                        className={cn(
                                            'w-full max-w-10 rounded-t-xl transition-all duration-300',
                                            isCurrent
                                                ? 'bg-linear-to-t from-primary to-primary/80 shadow-md shadow-primary/25 ring-2 ring-primary/40'
                                                : hasData
                                                  ? 'bg-primary/30 dark:bg-primary/25 group-hover:bg-primary/45'
                                                  : 'bg-muted/70 dark:bg-muted/40 group-hover:bg-muted'
                                        )}
                                    />

                                    {/* Month Label */}
                                    <span
                                        className={cn(
                                            'mt-2 font-mono text-[11px] transition-colors',
                                            isCurrent
                                                ? 'font-bold text-foreground'
                                                : 'text-muted-foreground group-hover:text-foreground'
                                        )}
                                    >
                                        {m.month}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
