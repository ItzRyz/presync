import Link from 'next/link';
import { isClassMember, isInSemester, OUTCOME_LABELS, tallyAttendance } from '@/lib/attendance';
import {
    getActiveSemester,
    listAttendanceHistoryForUser,
    listClassesWithDivision,
    loadAttendanceData,
    loadDuesStatuses,
} from '@/lib/db/queries';
import { duesMonthLabel, monthName } from '@/lib/dues';
import type { AuthUserWithRoles } from '@/lib/rbac';
import { DAY_LABELS } from '@/lib/validation/class.schema';
import { greeting } from '@/lib/wib';
import { MemberCard } from '@/components/attendance/member-card';
import { Card } from '@/components/ui/card';

const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });
const rupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

/** Beranda pribadi: kartu, iuran, dan kehadiran milik pengguna yang login saja. */
export async function MemberHome({ user, isStaff }: { user: AuthUserWithRoles; isStaff: boolean }) {
    const [semester, attendanceData, allClasses, history, duesStatuses] = await Promise.all([
        getActiveSemester(),
        loadAttendanceData({ userId: user.id }),
        listClassesWithDivision(),
        listAttendanceHistoryForUser(user.id, 5),
        loadDuesStatuses(user.id),
    ]);

    const dues = duesStatuses.get(user.id);
    const tally = tallyAttendance(
        attendanceData,
        (s) => !semester || isInSemester(s.class.semesterId, s.sessionDate, semester)
    );
    const [me] = attendanceData.members;
    const classes = allClasses.filter(
        (c) =>
            c.isActive && isClassMember(me, c) && (!semester || !c.semesterId || c.semesterId === semester.id)
    );

    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                    {greeting()}, {user.fullName.split(' ')[0]}
                </h1>
                {isStaff && (
                    <Link href="/dashboard" className="text-sm font-medium text-primary hover:underline">
                        Dashboard pengurus
                    </Link>
                )}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2">
                <MemberCard
                    fullName={user.fullName}
                    email={user.email}
                    barcodeId={user.barcodeId}
                    batch={user.batch}
                    divisionName={user.division?.name ?? null}
                    roles={user.roles}
                />

                <div className="grid gap-4">
                    <Card className="gap-2 p-5">
                        <h2 className="text-sm font-semibold">Iuran</h2>
                        {!dues || dues.state === 'NOT_BILLED' ? (
                            <p className="text-sm text-muted-foreground">Belum ada iuran yang ditagih.</p>
                        ) : (
                            <>
                                <p className="flex items-baseline justify-between gap-3 text-sm">
                                    <span>{monthName(dues.currentMonth)}</span>
                                    <span className="text-right font-medium">
                                        {dues.current ? duesMonthLabel(dues.current) : 'Tidak ditagih'}
                                    </span>
                                </p>
                                {dues.arrears.length > 0 && (
                                    <div className="grid gap-1 border-t border-border pt-2 text-sm">
                                        <p className="font-medium text-destructive">Tunggakan</p>
                                        {dues.arrears.map((m) => (
                                            <p key={m.month} className="flex justify-between gap-3">
                                                <span>{monthName(m.month)}</span>
                                                <span className="font-mono">{rupiah(m.amount - m.paid)}</span>
                                            </p>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                        {dues && dues.prepaid > 0 && (
                            <p className="text-sm text-muted-foreground">
                                Dibayar di muka: {rupiah(dues.prepaid)}
                            </p>
                        )}
                        <Link href="/finance" className="w-fit text-sm font-medium text-primary hover:underline">
                            Lihat kas
                        </Link>
                    </Card>

                    <Card className="gap-2 p-5">
                        <h2 className="text-sm font-semibold">Kehadiran {semester?.name ?? ''}</h2>
                        {tally.rate === null && tally.excused === 0 ? (
                            <p className="text-sm text-muted-foreground">Belum ada pertemuan yang dihitung.</p>
                        ) : (
                            <>
                                {tally.rate !== null && (
                                    <p className="font-mono text-2xl font-bold">{tally.rate}%</p>
                                )}
                                <p className="text-sm text-muted-foreground">
                                    {tally.present} hadir (termasuk {tally.late} terlambat), {tally.excused} izin,{' '}
                                    {tally.absent} alfa
                                </p>
                            </>
                        )}
                    </Card>

                    <Card className="gap-2 p-5">
                        <h2 className="text-sm font-semibold">Kelas saya</h2>
                        {classes.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Belum ada kelas aktif untuk divisi dan angkatan Anda.
                            </p>
                        ) : (
                            <ul className="divide-y divide-border">
                                {classes.map((c) => (
                                    <li key={c.id}>
                                        <Link
                                            href={`/classes/${c.id}`}
                                            className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm hover:text-primary"
                                        >
                                            <span className="font-medium">{c.name}</span>
                                            <span className="shrink-0 text-muted-foreground">
                                                {DAY_LABELS[c.dayOfWeek]}, {c.startTime.slice(0, 5)}–{c.endTime.slice(0, 5)}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card className="gap-2 p-5">
                        <h2 className="text-sm font-semibold">Kehadiran terakhir</h2>
                        {history.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Belum ada kehadiran tercatat.</p>
                        ) : (
                            <ul className="divide-y divide-border">
                                {history.map((h) => (
                                    <li key={h.id} className="flex justify-between gap-3 py-2 text-sm">
                                        <div className="min-w-0">
                                            <p className="font-medium">{h.session.topic}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {h.session.class.name} ·{' '}
                                                {dateFormatter.format(new Date(h.session.sessionDate))}
                                            </p>
                                        </div>
                                        <span className="shrink-0">{OUTCOME_LABELS[h.status]}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <Link
                            href="/classes/history"
                            className="w-fit text-sm font-medium text-primary hover:underline"
                        >
                            Semua riwayat
                        </Link>
                    </Card>
                </div>
            </div>
        </div>
    );
}
