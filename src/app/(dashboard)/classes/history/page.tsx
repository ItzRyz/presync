import { connection } from 'next/server';
import { CheckCircle2, Clock, History } from 'lucide-react';
import { isInSemester, tallyAttendance } from '@/lib/attendance';
import {
    getActiveSemester,
    listAttendanceHistoryForUser,
    listBatches,
    listRecentAttendanceHistory,
    listSemesters,
    loadAttendanceData,
} from '@/lib/db/queries';
import { hasAnyRole, requireMenuAccess } from '@/lib/rbac';
import { ATTENDANCE_STATUS_LABELS } from '@/lib/validation/attendance.schema';
import { SemesterBatchFilter } from '@/components/classes/semester-batch-filter';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ExportCsvButton } from '@/components/ui/export-csv-button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

const METHOD_LABELS = { QR_CODE: 'QR Code', BARCODE_128: 'Code 128', MANUAL: 'Input Manual' } as const;

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
});

export default async function ClassesHistoryPage({
    searchParams,
}: {
    searchParams: Promise<{ semester?: string; batch?: string }>;
}) {
    await connection();
    const user = await requireMenuAccess('classes.history');
    const resolved = await searchParams;

    const [activeSemester, semesters, batches] = await Promise.all([
        getActiveSemester(),
        listSemesters(),
        listBatches(),
    ]);

    const selectedSemesterId = resolved.semester ?? activeSemester?.id ?? 'ALL';
    const selectedBatchId = resolved.batch ?? 'ALL';
    const selectedSemesterObj = semesters.find((s) => s.id === selectedSemesterId);
    const selectedBatchObj = batches.find((b) => b.id === selectedBatchId);

    const showAll = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const [rawRecords, attendanceData] = await Promise.all([
        showAll ? listRecentAttendanceHistory() : listAttendanceHistoryForUser(user.id),
        loadAttendanceData(showAll ? {} : { userId: user.id }),
    ]);

    const records = rawRecords.filter((r) => {
        if (selectedSemesterId !== 'ALL') {
            const { sessionDate, class: cls } = r.session;
            if (selectedSemesterObj && !isInSemester(cls.semesterId, sessionDate, selectedSemesterObj)) {
                return false;
            }
        }
        if (selectedBatchId !== 'ALL' && selectedBatchObj) {
            const matchesClassBatch = r.session.class.batchId === selectedBatchId;
            const matchesUserBatch =
                r.user.batchId === selectedBatchId || r.user.batch === selectedBatchObj.code;
            if (!matchesClassBatch && !matchesUserBatch) return false;
        }
        return true;
    });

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

    const { present, rate } = tallyAttendance(
        attendanceData,
        (session, member) =>
            (selectedSemesterId === 'ALL' ||
                !selectedSemesterObj ||
                isInSemester(session.class.semesterId, session.sessionDate, selectedSemesterObj)) &&
            (selectedBatchId === 'ALL' ||
                !selectedBatchObj ||
                session.class.batchId === selectedBatchId ||
                member.batchId === selectedBatchId ||
                member.batch === selectedBatchObj.code)
    );

    return (
        <div className="grid gap-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Riwayat Presensi
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {showAll
                            ? 'Menampilkan catatan kehadiran anggota lintas semester dan batch.'
                            : 'Daftar kehadiran Anda pada sesi pertemuan kelas ISC.'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <SemesterBatchFilter
                        semesters={semesters}
                        batches={batches}
                        selectedSemesterId={selectedSemesterId}
                        selectedBatchId={selectedBatchId}
                    />
                    <ExportCsvButton
                        filename={`riwayat-presensi-isc-${new Date().toISOString().slice(0, 10)}`}
                        headers={csvHeaders}
                        rows={csvRows}
                        label="Ekspor Riwayat CSV"
                    />
                </div>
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
                        <span className="font-mono text-2xl font-bold text-foreground">{present}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Hadir di Sesi yang Sudah Ditutup</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Clock className="size-4" />
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">
                            {rate === null ? '–' : `${rate}%`}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Persentase Kehadiran</p>
                    </div>
                </Card>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Waktu Tercatat</TableHead>
                            {showAll && <TableHead>Anggota</TableHead>}
                            <TableHead>Kelas &amp; Divisi</TableHead>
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

