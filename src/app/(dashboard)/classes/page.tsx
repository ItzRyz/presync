import Link from 'next/link';
import { redirect } from 'next/navigation';
import { listClassesWithDivision, listDivisions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { CreateClassDialog } from '@/components/classes/create-class-dialog';
import { EditClassDialog } from '@/components/classes/edit-class-dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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
        <div className="grid gap-4">
            <div className="flex items-center justify-between gap-2">
                <div>
                    <h1 className="text-lg font-semibold">Kelas Rutin</h1>
                    <p className="text-sm text-muted-foreground">Jadwal kelas mingguan per divisi.</p>
                </div>
                {canManage && <CreateClassDialog divisions={divisionOptions} />}
            </div>

            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Kelas</TableHead>
                        <TableHead>Divisi</TableHead>
                        <TableHead>Jadwal</TableHead>
                        <TableHead>Status</TableHead>
                        {canManage && <TableHead className="text-right">Aksi</TableHead>}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {classList.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={canManage ? 5 : 4} className="text-center text-muted-foreground">
                                Belum ada kelas.
                            </TableCell>
                        </TableRow>
                    ) : (
                        classList.map((c) => (
                            <TableRow key={c.id}>
                                <TableCell>
                                    <Link href={`/classes/${c.id}`} className="font-medium hover:underline">
                                        {c.name}
                                    </Link>
                                    {c.description && (
                                        <span className="block text-xs text-muted-foreground">{c.description}</span>
                                    )}
                                </TableCell>
                                <TableCell>{c.division.name}</TableCell>
                                <TableCell>
                                    {DAY_LABELS[c.dayOfWeek]}, {formatTime(c.startTime)}–{formatTime(c.endTime)}
                                </TableCell>
                                <TableCell>
                                    <Badge variant={c.isActive ? 'secondary' : 'outline'}>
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
    );
}
