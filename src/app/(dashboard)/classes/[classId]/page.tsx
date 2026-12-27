import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ArrowLeft, CalendarDays, ScanLine } from 'lucide-react';
import { z } from 'zod';
import {
    countedOutcome,
    findStatus,
    indexRecords,
    isClassMember,
    OUTCOME_LABELS,
    type AttendanceOutcome,
} from '@/lib/attendance';
import { findClassWithSessions, listActiveMembers, loadAttendanceData } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { ClassRecapButton } from '@/components/classes/class-recap-button';
import { CreateSessionDialog } from '@/components/classes/create-session-dialog';
import { SessionAttendanceManager } from '@/components/classes/session-attendance-manager';
import { SessionToggleButton } from '@/components/classes/session-toggle-button';

export const instant = false;
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const formatTime = (value: string) => value.slice(0, 5);

function OwnStatus({ outcome, isOpen }: { outcome?: AttendanceOutcome; isOpen: boolean }) {
    if (!outcome) {
        return (
            <span className="text-xs text-muted-foreground">
                {isOpen ? 'Belum tercatat' : 'Tidak dihitung'}
            </span>
        );
    }
    return (
        <Badge variant={outcome === 'PRESENT' ? 'default' : outcome === 'ABSENT' ? 'destructive' : 'secondary'}>
            {OUTCOME_LABELS[outcome]}
        </Badge>
    );
}

export default async function ClassDetailPage({ params }: { params: Promise<{ classId: string }> }) {
    await connection();
    const { classId } = await params;
    // Cegah error Postgres "invalid input syntax for type uuid" dari URL sembarang.
    if (!z.uuid().safeParse(classId).success) notFound();

    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canManage = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);

    const [classData, activeMembers, ownData] = await Promise.all([
        findClassWithSessions(classId, canManage ? undefined : user.id),
        canManage ? listActiveMembers() : Promise.resolve([]),
        canManage ? null : loadAttendanceData({ classId, userId: user.id }),
    ]);
    if (!classData) notFound();

    const ownOutcomes = new Map<string, AttendanceOutcome>();
    if (ownData) {
        const index = indexRecords(ownData.records);
        for (const session of ownData.sessions) {
            for (const member of ownData.members) {
                const status = findStatus(index, session, member);
                // Status yang tercatat tetap ditampilkan walau tidak dihitung (tamu, sesi masih dibuka).
                const outcome = status ?? countedOutcome(member, session, status);
                if (outcome) ownOutcomes.set(session.id, outcome);
            }
        }
    }

    const memberOptions = activeMembers.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        barcodeId: m.barcodeId,
        divisionName: m.division?.name ?? null,
    }));
    const sessions = classData.sessions.map((s) => ({
        ...s,
        attendances: s.attendances.map((a) => ({
            ...a,
            isGuest: !isClassMember(a.user, classData),
        })),
    }));
    const openSession = classData.sessions.find((s) => s.isOpen);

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
                {canManage && (
                    <div className="flex flex-wrap items-center gap-2">
                        {sessions.length > 0 && <ClassRecapButton classId={classData.id} />}
                        {classData.isActive && openSession && (
                            <Button
                                render={<Link href={`/classes/scan?sessionId=${openSession.id}`} />}
                                size="sm"
                                className="gap-1.5"
                            >
                                <ScanLine className="size-3.5" aria-hidden="true" />
                                Scan Sesi Aktif
                            </Button>
                        )}
                        {classData.isActive && <CreateSessionDialog classId={classData.id} />}
                    </div>
                )}
            </div>

            {classData.sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/60 p-12 text-center shadow-2xs">
                    <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-xs">
                        <CalendarDays className="size-7" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 font-heading text-lg font-semibold tracking-tight text-foreground">
                        Belum Ada Sesi Pertemuan
                    </h2>
                    <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                        Belum ada sesi pertemuan yang dibuat untuk kelas ini. Buka sesi baru untuk memulai presensi QR Code dan Barcode peserta.
                    </p>
                    {canManage && classData.isActive && (
                        <div className="mt-6">
                            <CreateSessionDialog classId={classData.id} />
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <div className="grid gap-3 md:hidden">
                        {sessions.map((s) => (
                            <Card key={s.id} className="grid gap-3 p-4 shadow-2xs">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="grid gap-1">
                                        <p className="font-medium text-foreground">{s.topic}</p>
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {s.sessionDate}
                                        </p>
                                    </div>
                                    <Badge variant={s.isOpen ? 'default' : 'outline'}>
                                        {s.isOpen ? 'Terbuka' : 'Ditutup'}
                                    </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                                    {canManage ? (
                                        <SessionAttendanceManager
                                            sessionId={s.id}
                                            sessionTopic={s.topic}
                                            sessionDate={s.sessionDate}
                                            attendances={s.attendances}
                                            activeMembers={memberOptions}
                                        />
                                    ) : (
                                        <OwnStatus outcome={ownOutcomes.get(s.id)} isOpen={s.isOpen} />
                                    )}
                                    {canManage && (
                                        <>
                                            {s.isOpen && (
                                                <Button
                                                    render={<Link href={`/classes/scan?sessionId=${s.id}`} />}
                                                    size="sm"
                                                    className="gap-1.5"
                                                >
                                                    <ScanLine className="size-3.5" aria-hidden="true" />
                                                    Scan Presensi
                                                </Button>
                                            )}
                                            <SessionToggleButton sessionId={s.id} isOpen={s.isOpen} />
                                        </>
                                    )}
                                </div>
                            </Card>
                        ))}
                    </div>

                    <div className="hidden overflow-hidden rounded-xl border border-border bg-card shadow-2xs md:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40">
                                    <TableHead className="w-[16%]">Tanggal</TableHead>
                                    <TableHead className="w-[28%]">Topik Pertemuan</TableHead>
                                    <TableHead className="w-[24%]">
                                        {canManage ? 'Kehadiran Peserta' : 'Kehadiran Saya'}
                                    </TableHead>
                                    <TableHead className="w-[12%]">Status Sesi</TableHead>
                                    {canManage && <TableHead className="w-[20%] text-right">Aksi Sesi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sessions.map((s) => (
                                    <TableRow key={s.id}>
                                        <TableCell className="font-mono text-xs">
                                            {s.sessionDate}
                                        </TableCell>
                                        <TableCell className="font-medium">{s.topic}</TableCell>
                                        <TableCell>
                                            {canManage ? (
                                                <SessionAttendanceManager
                                                    sessionId={s.id}
                                                    sessionTopic={s.topic}
                                                    sessionDate={s.sessionDate}
                                                    attendances={s.attendances}
                                                    activeMembers={memberOptions}
                                                />
                                            ) : (
                                                <OwnStatus outcome={ownOutcomes.get(s.id)} isOpen={s.isOpen} />
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={s.isOpen ? 'default' : 'outline'}>
                                                {s.isOpen ? 'Terbuka' : 'Ditutup'}
                                            </Badge>
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="text-right">
                                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                    {s.isOpen && (
                                                        <Button
                                                            render={<Link href={`/classes/scan?sessionId=${s.id}`} />}
                                                            size="sm"
                                                            className="gap-1.5"
                                                        >
                                                            <ScanLine className="size-3.5" aria-hidden="true" />
                                                            Scan Presensi
                                                        </Button>
                                                    )}
                                                    <SessionToggleButton
                                                        sessionId={s.id}
                                                        isOpen={s.isOpen}
                                                    />
                                                </div>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </>
            )}
        </div>
    );
}
