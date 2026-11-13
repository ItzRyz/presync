'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, History, ScanLine } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ClassesSubnav({ allowedMenus }: { allowedMenus: string[] }) {
    const pathname = usePathname();

    const navItems = [
        ...(allowedMenus.includes('classes.list')
            ? [
                  {
                      href: '/classes',
                      label: 'Jadwal Kelas',
                      icon: CalendarDays,
                      exact: true,
                  },
              ]
            : []),
        ...(allowedMenus.includes('classes.scan')
            ? [
                  {
                      href: '/classes/scan',
                      label: 'Stasiun Scanner',
                      icon: ScanLine,
                      exact: false,
                  },
              ]
            : []),
        ...(allowedMenus.includes('classes.history')
            ? [
                  {
                      href: '/classes/history',
                      label: 'Riwayat Presensi',
                      icon: History,
                      exact: false,
                  },
              ]
            : []),
    ];

    return (
        <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/70 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Akademik &amp; Presensi
                </div>
                <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-foreground">
                    Kelas, Sesi &amp; Presensi ISC
                </h2>
            </div>

            <nav className="flex flex-wrap items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 p-1">
                {navItems.map((item) => {
                    const isActive = item.exact
                        ? pathname === item.href ||
                          (pathname.startsWith('/classes/') &&
                              !pathname.startsWith('/classes/scan') &&
                              !pathname.startsWith('/classes/history'))
                        : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                                isActive
                                    ? 'bg-card text-foreground shadow-xs ring-1 ring-border/60 font-semibold'
                                    : 'text-muted-foreground hover:text-foreground'
                            )}
                        >
                            <Icon className="size-3.5" />
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
