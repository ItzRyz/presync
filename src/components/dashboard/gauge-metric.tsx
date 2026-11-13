'use client';

import { ArrowUpRight, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface GaugeMetricProps {
    value: number; // 0 to 100
    title?: string;
    subtitle?: string;
    presentSessions: number;
    totalSessions: number;
}

export function GaugeMetric({
    value = 51.2,
    title = 'Tingkat Presensi Hadir',
    subtitle = 'Rasio kehadiran mahasiswa di seluruh sesi kelas aktif',
    presentSessions,
    totalSessions,
}: GaugeMetricProps) {
    // Generate dashed ticks for the semi-circular arc
    // Angle runs from 180 deg (left) to 0 deg (right), total 180 degrees
    const totalTicks = 20;
    const activeTicks = Math.round((Math.min(Math.max(value, 0), 100) / 100) * totalTicks);
    const radius = 64;
    const centerX = 80;
    const centerY = 74;

    const round3 = (n: number) => Number(n.toFixed(3));

    const ticks = Array.from({ length: totalTicks }, (_, i) => {
        // angle in radians: from PI to 0
        const angle = Math.PI - (i / (totalTicks - 1)) * Math.PI;
        const x1 = round3(centerX + (radius - 8) * Math.cos(angle));
        const y1 = round3(centerY - (radius - 8) * Math.sin(angle));
        const x2 = round3(centerX + radius * Math.cos(angle));
        const y2 = round3(centerY - radius * Math.sin(angle));
        const isActive = i < activeTicks;

        return { x1, y1, x2, y2, isActive };
    });

    return (
        <Card className="relative overflow-hidden rounded-2xl border-border/60 bg-card/85 backdrop-blur-md shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                    <CardTitle className="text-sm font-semibold tracking-tight text-foreground">
                        {title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground line-clamp-1">{subtitle}</p>
                </div>
                <div className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <ArrowUpRight className="size-3.5" />
                </div>
            </CardHeader>
            <CardContent className="pt-2">
                {/* Gauge SVG Container */}
                <div className="relative flex flex-col items-center justify-center">
                    <svg viewBox="0 0 160 90" className="w-48 overflow-visible">
                        {ticks.map((t, idx) => (
                            <line
                                key={idx}
                                x1={t.x1}
                                y1={t.y1}
                                x2={t.x2}
                                y2={t.y2}
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                className={
                                    t.isActive
                                        ? 'stroke-primary transition-colors duration-500'
                                        : 'stroke-muted/60 dark:stroke-muted/40'
                                }
                            />
                        ))}
                    </svg>

                    {/* Centered Percentage Value */}
                    <div className="absolute top-10 flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            <TrendingUp className="size-2.5" />
                            +5.2%
                        </span>
                        <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-foreground">
                            {value}%
                        </div>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                            Rasio Hadir
                        </span>
                    </div>
                </div>

                <p className="mt-4 text-center text-xs text-muted-foreground">
                    Performa kehadiran kelas semester berjalan tergolong sangat baik.
                </p>

                {/* Twin Footer Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
                    <div className="text-center">
                        <p className="text-[11px] text-muted-foreground">Sesi Hadir</p>
                        <p className="font-mono text-base font-bold text-foreground">
                            {presentSessions} Sesi
                        </p>
                    </div>
                    <div className="border-l border-border/60 text-center">
                        <p className="text-[11px] text-muted-foreground">Total Absensi</p>
                        <p className="font-mono text-base font-bold text-foreground">
                            {totalSessions} Data
                        </p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

