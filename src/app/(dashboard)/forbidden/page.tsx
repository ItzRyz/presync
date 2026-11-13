import Link from 'next/link';
import { ArrowLeft, Home, Lock, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function ForbiddenPage() {
    return (
        <div className="flex min-h-[65vh] items-center justify-center px-4 py-10">
            <Card className="glass-card relative w-full max-w-lg overflow-hidden p-8 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/20 dark:text-rose-400">
                    <ShieldAlert className="size-8" />
                </div>

                <div className="mt-4 flex justify-center">
                    <Badge
                        variant="outline"
                        className="gap-1.5 border-rose-500/30 bg-rose-500/10 font-mono text-xs text-rose-600 dark:text-rose-400"
                    >
                        <Lock className="size-3" />
                        HTTP 403 &bull; AKSES DITOLAK
                    </Badge>
                </div>

                <h1 className="mt-4 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    Anda Tidak Memiliki Izin Akses
                </h1>

                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    Halaman atau menu yang Anda tuju dibatasi oleh kebijakan RBAC (Role-Based Access Control)
                    atau override akun. Hubungi Administrator apabila Anda memerlukan akses ke modul ini.
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <Button render={<Link href="/dashboard" />} className="gap-2 rounded-full">
                        <Home className="size-4" />
                        Kembali ke Dashboard
                    </Button>
                    <Button render={<Link href="/classes" />} variant="outline" className="gap-2 rounded-full">
                        <ArrowLeft className="size-4" />
                        Buka Kelas &amp; Presensi
                    </Button>
                </div>
            </Card>
        </div>
    );
}

