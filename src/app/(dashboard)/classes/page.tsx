import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listClassesWithDivision, listDivisions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { CreateClassDialog } from '@/components/classes/create-class-dialog';
import { EditClassDialog } from '@/components/classes/edit-class-dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const instant = false;

/** "HH:MM:SS" dari Postgres -> "HH:MM" */
const formatTime = (value: string) => value.slice(0, 5);

export default async function ClassesPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const canManage = hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']);
    const [classList, divisionList] = await Promise.all([
        listClassesWithDivision(),
        canManage ? listDivisions() : Promise.resolve([]),
    ]);

    const divisionOptions = divisionList.map((d) => ({ id: d.id, name: d.name }));

    return (
        <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="font-heading text-xl font-semibold tracking-tight">
                        Jadwal Kelas Rutin
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Daftar kelas mingguan per divisi. Klik nama kelas untuk mengelola sesi pertemuan.
                    </p>
                </div>
                {canManage && <CreateClassDialog divisions={divisionOptions} />}
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            <TableHead>Nama Kelas</TableHead>
                            <TableHead>Divisi</TableHead>
                            <TableHead>Jadwal Mingguan</TableHead>
                            <TableHead>Status</TableHead>
                            {canManage && <TableHead className="text-right">Aksi</TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {classList.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={canManage ? 5 : 4}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    Belum ada jadwal kelas rutin.{' '}
                                    {canManage
                                        ? 'Gunakan tombol "Buat Kelas" di kanan atas untuk menambahkan jadwal pertama.'
                                        : 'Pengelola kelas belum menambahkan jadwal.'}
                                </TableCell>
                            </TableRow>
                        ) : (
                            classList.map((c) => (
                                <TableRow key={c.id}>
                                    <TableCell>
                                        <Link
                                            href={`/classes/${c.id}`}
                                            className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                                        >
                                            {c.name}
                                        </Link>
                                        {c.description && (
                                            <span className="block text-xs text-muted-foreground">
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
                                    {canManage && (
                                        <TableCell className="text-right">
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
