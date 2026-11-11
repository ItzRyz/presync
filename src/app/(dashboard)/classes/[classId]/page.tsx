import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { z } from 'zod';
import { findClassWithSessions, listActiveMembers } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { CreateSessionDialog } from '@/components/classes/create-session-dialog';
import { SessionAttendanceManager } from '@/components/classes/session-attendance-manager';
import { SessionToggleButton } from '@/components/classes/session-toggle-button';

export const instant = false;
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const formatTime = (value: string) => value.slice(0, 5);

export default async function ClassDetailPage({ params }: { params: Promise<{ classId: string }> }) {
    const { classId } = await params;
    // Cegah error Postgres "invalid input syntax for type uuid" dari URL sembarang.
    if (!z.uuid().safeParse(classId).success) notFound();

    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canManage = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);

    const [classData, activeMembers] = await Promise.all([
        findClassWithSessions(classId),
        canManage ? listActiveMembers() : Promise.resolve([]),
    ]);
    if (!classData) notFound();

    const memberOptions = activeMembers.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        barcodeId: m.barcodeId,
        divisionName: m.division?.name ?? null,
    }));

    return (
        <div className="grid gap-5">
            <div>
                <Link
                    href="/classes"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Kembali ke daftar kelas
                </Link>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-5 shadow-2xs">
                <div className="grid gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-heading text-xl font-semibold tracking-tight">
                            {classData.name}
                        </h1>
                        <Badge variant="secondary">{classData.division.name}</Badge>
                        <Badge variant={classData.isActive ? 'default' : 'outline'}>
                            {classData.isActive ? 'Kelas Aktif' : 'Diarsipkan'}
                        </Badge>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">
                        {DAY_LABELS[classData.dayOfWeek]}, {formatTime(classData.startTime)} -{' '}
                        {formatTime(classData.endTime)}
                    </p>
                    {classData.description && (
                        <p className="pt-1 text-sm text-muted-foreground">{classData.description}</p>
                    )}
                </div>
                {canManage && classData.isActive && <CreateSessionDialog classId={classData.id} />}
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Tanggal</TableHead>
                            <TableHead>Topik Pertemuan</TableHead>
                            <TableHead>Kehadiran Peserta</TableHead>
                            <TableHead>Status Sesi</TableHead>
                            {canManage && <TableHead className="text-right">Aksi Sesi</TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {classData.sessions.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={canManage ? 5 : 4}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    Belum ada sesi pertemuan pada kelas ini.{' '}
                                    {canManage && classData.isActive
                                        ? 'Klik "Buka Sesi Baru" untuk memulai absensi pertemuan.'
                                        : ''}
                                </TableCell>
                            </TableRow>
                        ) : (
                            classData.sessions.map((s) => (
                                <TableRow key={s.id}>
                                    <TableCell className="font-mono text-xs">
                                        {s.sessionDate}
                                    </TableCell>
                                    <TableCell className="font-medium">{s.topic}</TableCell>
                                    <TableCell>
                                        <SessionAttendanceManager
                                            sessionId={s.id}
                                            sessionTopic={s.topic}
                                            sessionDate={s.sessionDate}
                                            attendances={s.attendances}
                                            activeMembers={memberOptions}
                                            canManage={canManage}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={s.isOpen ? 'default' : 'outline'}>
                                            {s.isOpen ? 'Terbuka' : 'Ditutup'}
                                        </Badge>
                                    </TableCell>
                                    {canManage && (
                                        <TableCell className="text-right">
                                            <SessionToggleButton
                                                sessionId={s.id}
                                                isOpen={s.isOpen}
                                            />
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
