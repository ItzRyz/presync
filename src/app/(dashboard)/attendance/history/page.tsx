import { redirect } from 'next/navigation';
import { listAttendanceHistoryForUser, listRecentAttendanceHistory } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const METHOD_LABELS = { QR_CODE: 'QR', BARCODE_128: 'Code 128', MANUAL: 'Manual' } as const;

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
    const records = showAll ? await listRecentAttendanceHistory() : await listAttendanceHistoryForUser(user.id);

    return (
        <div className="grid gap-4">
            <div>
                <h1 className="text-lg font-semibold">Riwayat Absensi</h1>
                <p className="text-sm text-muted-foreground">
                    {showAll ? '100 catatan kehadiran terbaru.' : 'Catatan kehadiran Anda.'}
                </p>
            </div>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Waktu scan</TableHead>
                        {showAll && <TableHead>Anggota</TableHead>}
                        <TableHead>Kelas</TableHead>
                        <TableHead>Topik</TableHead>
                        <TableHead>Metode</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {records.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={showAll ? 5 : 4} className="text-center text-muted-foreground">
                                Belum ada catatan kehadiran.
                            </TableCell>
                        </TableRow>
                    ) : (
                        records.map((r) => (
                            <TableRow key={r.id}>
                                <TableCell>{dateTimeFormatter.format(r.scannedAt)}</TableCell>
                                {showAll && (
                                    <TableCell>
                                        {r.user.fullName}{' '}
                                        <span className="font-mono text-xs text-muted-foreground">{r.user.barcodeId}</span>
                                    </TableCell>
                                )}
                                <TableCell>
                                    {r.session.class.name}
                                    <span className="block text-xs text-muted-foreground">
                                        {r.session.class.division.name}
                                    </span>
                                </TableCell>
                                <TableCell>{r.session.topic}</TableCell>
                                <TableCell>
                                    <Badge variant="outline">{METHOD_LABELS[r.scanMethod]}</Badge>
                                </TableCell>
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
