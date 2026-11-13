import { redirect } from 'next/navigation';
import { CheckCircle2, Clock, History } from 'lucide-react';
import { listAttendanceHistoryForUser, listRecentAttendanceHistory } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ATTENDANCE_STATUS_LABELS } from '@/lib/validation/attendance.schema';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ExportCsvButton } from '@/components/ui/export-csv-button';

export const instant = false;

const METHOD_LABELS = { QR_CODE: 'QR Code', BARCODE_128: 'Code 128', MANUAL: 'Input Manual' } as const;

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
});

export default async function AttendanceHistoryPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    // Pengelola kelas melihat semua catatan terbaru; anggota hanya riwayatnya sendiri.
    const showAll = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const records = showAll
        ? await listRecentAttendanceHistory()
        : await listAttendanceHistoryForUser(user.id);

    const csvHeaders = [
        'Waktu Tercatat',
        ...(showAll ? ['Nama Anggota', 'Barcode ID'] : []),
        'Kelas',
        'Divisi',
        'Topik Sesi',
        'Status Kehadiran',
        'Metode Pindai',
    ];

    const csvRows = records.map((r) => [
        new Date(r.scannedAt).toISOString(),
        ...(showAll ? [r.user.fullName, r.user.barcodeId] : []),
        r.session.class.name,
        r.session.class.division?.name || '-',
        r.session.topic,
        ATTENDANCE_STATUS_LABELS[r.status] || r.status,
        METHOD_LABELS[r.scanMethod] || r.scanMethod,
    ]);

    const presentCount = records.filter((r) => r.status === 'PRESENT').length;
    const rate = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 100;

    return (
        <div className="grid gap-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Riwayat Absensi
                    </h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        {showAll
                            ? 'Menampilkan 100 catatan kehadiran terbaru seluruh anggota.'
                            : 'Daftar kehadiran Anda pada sesi pertemuan kelas ISC.'}
                    </p>
                </div>
                <ExportCsvButton
                    filename={`riwayat-presensi-isc-${new Date().toISOString().slice(0, 10)}`}
                    headers={csvHeaders}
                    rows={csvRows}
                    label="Ekspor Riwayat CSV"
                />
            </div>

            {/* KPI Summary Row */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <History className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{records.length}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Catatan Presensi</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{presentCount}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Kehadiran (Hadir)</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Clock className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{rate}%</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Rasio Kehadiran</p>
                    </div>
                </Card>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Waktu Tercatat</TableHead>
                            {showAll && <TableHead>Anggota</TableHead>}
                            <TableHead>Kelas & Divisi</TableHead>
                            <TableHead>Topik Sesi</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Metode</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {records.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={showAll ? 6 : 5}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    Belum ada catatan kehadiran. Hadiri sesi kelas dan pindai Kartu Anggota Anda untuk mencatat kehadiran.
                                </TableCell>
                            </TableRow>
                        ) : (
                            records.map((r) => (
                                <TableRow key={r.id}>
                                    <TableCell className="font-mono text-xs">
                                        {dateTimeFormatter.format(r.scannedAt)}
                                    </TableCell>
                                    {showAll && (
                                        <TableCell>
                                            <span className="font-medium">{r.user.fullName}</span>
                                            <span className="block font-mono text-xs text-muted-foreground">
                                                {r.user.barcodeId}
                                            </span>
                                        </TableCell>
                                    )}
                                    <TableCell>
                                        <span className="font-medium">{r.session.class.name}</span>
                                        <span className="block text-xs text-muted-foreground">
                                            {r.session.class.division.name}
                                        </span>
                                    </TableCell>
                                    <TableCell>{r.session.topic}</TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={
                                                r.status === 'PRESENT'
                                                    ? 'default'
                                                    : r.status === 'LATE'
                                                      ? 'secondary'
                                                      : 'outline'
                                            }
                                        >
                                            {ATTENDANCE_STATUS_LABELS[r.status]}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{METHOD_LABELS[r.scanMethod]}</Badge>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
