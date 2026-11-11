import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { findClassWithSessions, listActiveMembers } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { CreateSessionDialog } from '@/components/classes/create-session-dialog';
import { SessionAttendanceManager } from '@/components/classes/session-attendance-manager';
import { SessionToggleButton } from '@/components/classes/session-toggle-button';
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
        <div className="grid gap-4">
            <Link href="/classes" className="text-sm text-muted-foreground hover:underline">
                ← Semua kelas
            </Link>
            <div className="flex items-start justify-between gap-2">
                <div>
                    <h1 className="text-lg font-semibold">{classData.name}</h1>
                    <p className="text-sm text-muted-foreground">
                        {classData.division.name} · {DAY_LABELS[classData.dayOfWeek]},{' '}
                        {formatTime(classData.startTime)}–{formatTime(classData.endTime)}
                    </p>
                    {classData.description && <p className="pt-1 text-sm">{classData.description}</p>}
                </div>
                {canManage && classData.isActive && <CreateSessionDialog classId={classData.id} />}
            </div>

            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Tanggal</TableHead>
                        <TableHead>Topik</TableHead>
                        <TableHead>Kehadiran</TableHead>
                        <TableHead>Status Sesi</TableHead>
                        {canManage && <TableHead className="text-right">Aksi Sesi</TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {classData.sessions.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={canManage ? 5 : 4} className="text-center text-muted-foreground">
                                Belum ada sesi pertemuan.
                            </TableCell>
                        </TableRow>
                    ) : (
                        classData.sessions.map((s) => (
                            <TableRow key={s.id}>
                                <TableCell>{s.sessionDate}</TableCell>
                                <TableCell>{s.topic}</TableCell>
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
                                        <SessionToggleButton sessionId={s.id} isOpen={s.isOpen} />
                                    </TableCell>
                                )}
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
