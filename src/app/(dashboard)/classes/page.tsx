import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowRight, CalendarDays, CheckCircle2, Layers, Radio, ScanLine } from 'lucide-react';
import {
    getActiveSemester,
    listBatches,
    listClassesWithDivision,
    listDivisions,
    listOpenSessions,
    listSemesters,
} from '@/lib/db/queries';
import { hasAnyRole, requireMenuAccess } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { CloneClassButton } from '@/components/classes/clone-class-button';
import { CreateClassDialog } from '@/components/classes/create-class-dialog';
import { EditClassDialog } from '@/components/classes/edit-class-dialog';
import { SemesterBatchFilter } from '@/components/classes/semester-batch-filter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

/** "HH:MM:SS" dari Postgres -> "HH:MM" */
const formatTime = (value: string) => value.slice(0, 5);

export default async function ClassesPage({
    searchParams,
}: {
    searchParams: Promise<{ semester?: string; batch?: string }>;
}) {
    await connection();
    const user = await requireMenuAccess('classes.list');
    const resolved = await searchParams;

    const [activeSemester, semesters, batches] = await Promise.all([
        getActiveSemester(),
        listSemesters(),
        listBatches(),
    ]);

    const selectedSemesterId = resolved.semester ?? activeSemester?.id ?? 'ALL';
    const selectedBatchId = resolved.batch ?? 'ALL';

    const canManage = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const [classList, divisionList, openSessions] = await Promise.all([
        listClassesWithDivision({
            semesterId: selectedSemesterId,
            batchId: selectedBatchId,
        }),
        canManage ? listDivisions() : Promise.resolve([]),
        listOpenSessions(),
    ]);

    const divisionOptions = divisionList.map((d) => ({ id: d.id, name: d.name }));
    const batchOptions = batches.map((b) => ({ id: b.id, code: b.code, name: b.name }));
    const activeCount = classList.filter((c) => c.isActive).length;
    const uniqueDivisions = new Set(classList.map((c) => c.division?.name).filter(Boolean)).size;

    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                        Jadwal Kelas Rutin
                    </h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Daftar kelas mingguan per divisi, semester, dan batch. Klik nama kelas untuk mengelola sesi pertemuan.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <SemesterBatchFilter
                        semesters={semesters}
                        batches={batchOptions}
                        selectedSemesterId={selectedSemesterId}
                        selectedBatchId={selectedBatchId}
                    />
                    {canManage && classList.length > 0 && (
                        <CreateClassDialog divisions={divisionOptions} batches={batchOptions} />
                    )}
                </div>
            </div>

            {/* KPI Summary Row */}
            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <CalendarDays className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{classList.length}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Total Kelas Terdaftar</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{activeCount}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Kelas Aktif Berjalan</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Layers className="size-4" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <span className="font-mono text-2xl font-bold text-foreground">{uniqueDivisions}</span>
                        <p className="mt-0.5 text-xs text-muted-foreground">Divisi Terwakili</p>
                    </div>
                </Card>
            </div>

            {openSessions.length > 0 && (
                <Card className="glass-card border-primary/30 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <span className="flex size-2.5 rounded-full bg-emerald-500 animate-pulse" />
                            <h2 className="font-heading text-sm font-semibold text-foreground flex items-center gap-1.5">
                                <Radio className="size-4 text-primary" />
                                Sesi Sedang Dibuka ({openSessions.length})
                            </h2>
                        </div>
                        <span className="text-xs text-muted-foreground">
                            Klik detail kelas atau langsung buka stasiun scanner presensi
                        </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        {openSessions.map((sess) => (
                            <div
                                key={sess.id}
                                className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            href={`/classes/${sess.class.id}`}
                                            className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                        >
                                            {sess.class.name}
                                        </Link>
                                        <Badge variant="secondary" className="text-[10px]">
                                            {sess.class.division.name}
                                        </Badge>
                                    </div>
                                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                        {sess.topic} &bull; <span className="font-mono">{sess.sessionDate}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <Button
                                        render={<Link href={`/classes/${sess.class.id}`} />}
                                        variant="outline"
                                        size="xs"
                                    >
                                        Detail Sesi
                                    </Button>
                                    {canManage && (
                                        <Button
                                            render={<Link href={`/classes/scan?sessionId=${sess.id}`} />}
                                            size="xs"
                                            className="gap-1.5"
                                        >
                                            <ScanLine className="size-3.5" />
                                            Scan Absensi
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {classList.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-card/60 p-12 text-center shadow-2xs">
                    <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-xs">
                        <CalendarDays className="size-7" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 font-heading text-lg font-semibold tracking-tight text-foreground">
                        Belum Ada Jadwal Kelas Rutin
                    </h2>
                    <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                        Daftar kelas mingguan belum ditambahkan. Buat kelas untuk divisi Web Development, UI/UX, atau Machine Learning untuk memulai sesi pertemuan dan presensi.
                    </p>
                    {canManage && (
                        <div className="mt-6">
                            <CreateClassDialog
                                divisions={divisionOptions}
                                batches={batchOptions}
                                triggerLabel="Buat Kelas Baru Sekarang"
                                size="lg"
                            />
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <div className="grid gap-3 md:hidden">
                        {classList.map((c) => (
                            <Card key={c.id} className="grid gap-3 p-4 shadow-2xs">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="grid gap-1">
                                        <Link
                                            href={`/classes/${c.id}`}
                                            className="font-heading text-base font-semibold text-foreground hover:text-primary"
                                        >
                                            {c.name}
                                        </Link>
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {DAY_LABELS[c.dayOfWeek]}, {formatTime(c.startTime)} -{' '}
                                            {formatTime(c.endTime)}
                                        </p>
                                    </div>
                                    <Badge variant={c.isActive ? 'default' : 'outline'}>
                                        {c.isActive ? 'Aktif' : 'Diarsipkan'}
                                    </Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    <Badge variant="secondary">{c.division.name}</Badge>
                                    {c.semester && (
                                        <Badge variant="outline" className="text-[10px]">
                                            {c.semester.name}
                                        </Badge>
                                    )}
                                    {c.batch && (
                                        <Badge variant="outline" className="text-[10px] font-mono">
                                            Batch {c.batch.code}
                                        </Badge>
                                    )}
                                </div>
                                {c.description && (
                                    <p className="text-xs text-muted-foreground">{c.description}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                                    <Button
                                        render={<Link href={`/classes/${c.id}`} />}
                                        size="sm"
                                        className="flex-1 gap-1.5"
                                    >
                                        Lihat Sesi
                                        <ArrowRight className="size-3.5" aria-hidden="true" />
                                    </Button>
                                    {canManage && (
                                        <>
                                            {(!c.isActive ||
                                                (activeSemester &&
                                                    c.semesterId &&
                                                    c.semesterId !== activeSemester.id)) && (
                                                <CloneClassButton classId={c.id} />
                                            )}
                                            <EditClassDialog
                                                classItem={{
                                                    id: c.id,
                                                    name: c.name,
                                                    description: c.description,
                                                    divisionId: c.divisionId,
                                                    dayOfWeek: c.dayOfWeek,
                                                    startTime: c.startTime,
                                                    endTime: c.endTime,
                                                    isActive: c.isActive,
                                                }}
                                                divisions={divisionOptions}
                                            />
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
                                    <TableHead className="w-[30%]">Nama Kelas</TableHead>
                                    <TableHead className="w-[18%]">Divisi</TableHead>
                                    <TableHead className="w-[20%]">Jadwal Mingguan</TableHead>
                                    <TableHead className="w-[12%]">Status</TableHead>
                                    <TableHead className="w-[20%] text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {classList.map((c) => (
                                    <TableRow key={c.id}>
                                        <TableCell>
                                            <Link
                                                href={`/classes/${c.id}`}
                                                className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                                            >
                                                {c.name}
                                            </Link>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {c.semester && (
                                                    <Badge variant="outline" className="text-[10px]">
                                                        {c.semester.name}
                                                    </Badge>
                                                )}
                                                {c.batch && (
                                                    <Badge variant="outline" className="text-[10px] font-mono">
                                                        Batch {c.batch.code}
                                                    </Badge>
                                                )}
                                            </div>
                                            {c.description && (
                                                <span className="mt-1 block text-xs text-muted-foreground">
                                                    {c.description}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary">{c.division.name}</Badge>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs">
                                            {DAY_LABELS[c.dayOfWeek]}, {formatTime(c.startTime)} -{' '}
                                            {formatTime(c.endTime)}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={c.isActive ? 'default' : 'outline'}>
                                                {c.isActive ? 'Aktif' : 'Diarsipkan'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                <Button
                                                    render={<Link href={`/classes/${c.id}`} />}
                                                    size="sm"
                                                    className="gap-1.5"
                                                >
                                                    Lihat Sesi
                                                    <ArrowRight className="size-3.5" aria-hidden="true" />
                                                </Button>
                                                {canManage && (
                                                    <>
                                                        {(!c.isActive ||
                                                            (activeSemester &&
                                                                c.semesterId &&
                                                                c.semesterId !== activeSemester.id)) && (
                                                            <CloneClassButton classId={c.id} />
                                                        )}
                                                        <EditClassDialog
                                                            classItem={{
                                                                id: c.id,
                                                                name: c.name,
                                                                description: c.description,
                                                                divisionId: c.divisionId,
                                                                dayOfWeek: c.dayOfWeek,
                                                                startTime: c.startTime,
                                                                endTime: c.endTime,
                                                                isActive: c.isActive,
                                                            }}
                                                            divisions={divisionOptions}
                                                        />
                                                    </>
                                                )}
                                            </div>
                                        </TableCell>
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
