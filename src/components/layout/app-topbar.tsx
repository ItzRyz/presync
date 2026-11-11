'use client';

import { usePathname } from 'next/navigation';
import { Calendar, Sparkles } from 'lucide-react';
import type { RoleCode } from '@/lib/rbac';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
    '/dashboard': {
        title: 'Dashboard Utama',
        subtitle: 'Kartu Anggota & Ringkasan Metrik',
    },
    '/classes': {
        title: 'Jadwal Kelas Rutin',
        subtitle: 'Manajemen Kelas & Sesi Pertemuan ISC',
    },
    '/attendance/scan': {
        title: 'Stasiun Scan Absensi',
        subtitle: 'Pemindai Kamera & USB Barcode Scanner',
    },
    '/attendance/history': {
        title: 'Riwayat Absensi',
        subtitle: 'Log Kehadiran & Rekapitulasi Sesi',
    },
    '/finance/dues': {
        title: 'Input Uang Kas',
        subtitle: 'Pencatatan Pembayaran Iuran Kas Anggota',
    },
    '/finance/transactions': {
        title: 'Log Transaksi Kas',
        subtitle: 'Daftar Mutasi Kas Masuk & Keluar',
    },
    '/finance/ledger': {
        title: 'Buku Besar Kas Umum',
        subtitle: 'Rekapitulasi Keuangan & Kuitansi Digital',
    },
    '/admin/users': {
        title: 'Manajemen Pengguna',
        subtitle: 'Kontrol Hak Akses & Peran Sistem (RBAC)',
    },
};

export function AppTopbar({
    user,
}: {
    user: {
        fullName: string;
        roles: RoleCode[];
    };
}) {
    const pathname = usePathname();

    const currentMeta = PAGE_TITLES[pathname] ?? {
        title: pathname.startsWith('/classes/') ? 'Detail Sesi Pertemuan' : 'Ruang Kerja Presync',
        subtitle: 'Sistem Terpadu Informatics Study Club',
    };

    return (
        <header className="sticky top-0 z-20 hidden h-16 shrink-0 items-center justify-between border-b border-border/70 bg-card/60 px-6 backdrop-blur-md md:flex lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
                <div className="grid gap-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                        <h2 className="font-heading text-base font-bold tracking-tight text-foreground truncate">
                            {currentMeta.title}
                        </h2>
                        <span className="hidden lg:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Sistem Online
                        </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate hidden sm:block">
                        {currentMeta.subtitle}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <div className="hidden xl:flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                    <Calendar className="size-3.5 text-primary" />
                    <span>ISC Semester Ganjil 2026/2027</span>
                </div>

                <div className="h-4 w-px bg-border hidden xl:block" />

                <ThemeToggle />

                <div className="flex items-center gap-2 pl-1">
                    <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary">
                        {user.fullName.slice(0, 2).toUpperCase()}
                    </div>
                </div>
            </div>
        </header>
    );
}
