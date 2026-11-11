'use client';

import { useState } from 'react';
import { ArrowUpRight, Calendar, ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface MonthData {
    month: string;
    value: number; // in thousands or percentage
    displayNominal: string;
    rate: number;
    isActive?: boolean;
}

const DEFAULT_MONTHS: MonthData[] = [
    { month: 'Jan', value: 35, displayNominal: 'Rp 350.000', rate: 85 },
    { month: 'Feb', value: 45, displayNominal: 'Rp 450.000', rate: 90 },
    { month: 'Mar', value: 70, displayNominal: 'Rp 700.000', rate: 92 },
    { month: 'Apr', value: 60, displayNominal: 'Rp 600.000', rate: 88 },
    { month: 'Mei', value: 92, displayNominal: 'Rp 920.000', rate: 98, isActive: true },
    { month: 'Jun', value: 50, displayNominal: 'Rp 500.000', rate: 84 },
    { month: 'Jul', value: 40, displayNominal: 'Rp 400.000', rate: 80 },
    { month: 'Ags', value: 65, displayNominal: 'Rp 650.000', rate: 89 },
    { month: 'Sep', value: 55, displayNominal: 'Rp 550.000', rate: 87 },
];

interface ActivityBarChartProps {
    totalIn: number;
    totalOut: number;
    balance: number;
}

export function ActivityBarChart({ totalIn, totalOut, balance }: ActivityBarChartProps) {
    const [selectedMonth, setSelectedMonth] = useState('Mei');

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
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 rounded-full px-3 text-xs font-normal"
                    >
                        <Calendar className="size-3 text-muted-foreground" />
                        <span>Semester Ganjil</span>
                        <ChevronDown className="size-3 text-muted-foreground opacity-60" />
                    </Button>
                    <div className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-muted-foreground hover:text-foreground">
                        <ArrowUpRight className="size-3.5" />
                    </div>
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
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <TrendingUp className="size-2.5" />
                                +12%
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
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                <TrendingDown className="size-2.5" />
                                -4%
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bars Canvas Container */}
                <div className="relative mt-6 pt-10">
                    <div className="flex h-44 items-end justify-between gap-2 sm:gap-4 px-1">
                        {DEFAULT_MONTHS.map((m) => {
                            const isCurrent = m.isActive || m.month === selectedMonth;
                            return (
                                <div
                                    key={m.month}
                                    onClick={() => setSelectedMonth(m.month)}
                                    className="group relative flex flex-1 flex-col items-center justify-end cursor-pointer"
                                >
                                    {/* Highlighted Tooltip on Active Bar */}
                                    {isCurrent && (
                                        <div className="absolute -top-11 z-10 flex flex-col items-center animate-in fade-in zoom-in-95 duration-200">
                                            <div className="rounded-lg bg-foreground px-2 py-1 text-[10px] font-medium text-background shadow-lg whitespace-nowrap">
                                                <div className="flex items-center gap-1.5 font-mono">
                                                    <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                                                    <span>{m.displayNominal}</span>
                                                    <span className="opacity-60">&bull;</span>
                                                    <span>{m.rate}%</span>
                                                </div>
                                            </div>
                                            <div className="size-1.5 rotate-45 -mt-0.5 bg-foreground" />
                                        </div>
                                    )}

                                    {/* Bar Element */}
                                    <div
                                        style={{ height: `${m.value}%` }}
                                        className={`w-full max-w-10 rounded-t-xl transition-all duration-300 ${
                                            isCurrent
                                                ? 'bg-linear-to-t from-primary to-primary/80 shadow-md shadow-primary/25 ring-2 ring-primary/40'
                                                : 'bg-primary/20 dark:bg-primary/15 group-hover:bg-primary/35'
                                        }`}
                                    />

                                    {/* Month Label */}
                                    <span
                                        className={`mt-2 font-mono text-[11px] transition-colors ${
                                            isCurrent
                                                ? 'font-bold text-foreground'
                                                : 'text-muted-foreground group-hover:text-foreground'
                                        }`}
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

