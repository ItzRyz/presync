import type { AttendanceStatus } from '@/lib/validation/attendance.schema';
import { wibDateKey } from '@/lib/wib';

export const LATE_AFTER_MINUTES = 15;

export type AttendanceOutcome = AttendanceStatus | 'ABSENT';

export const OUTCOME_LABELS: Record<AttendanceOutcome, string> = {
    PRESENT: 'Hadir',
    LATE: 'Terlambat',
    EXCUSED: 'Izin',
    ABSENT: 'Alfa',
};

export interface ClassScope {
    divisionId: string;
    batchId: string | null;
    batch: { code: string } | null;
}

export interface MemberScope {
    divisionId: string | null;
    batchId: string | null;
    batch: string;
}

export interface AttendanceMember extends MemberScope {
    id: string;
    fullName: string;
    barcodeId: string;
    isActive: boolean;
    createdAt: Date;
}

export interface AttendanceSession {
    id: string;
    topic: string;
    sessionDate: string;
    isOpen: boolean;
    class: ClassScope & { id: string; semesterId: string | null };
}

export interface AttendanceData {
    sessions: AttendanceSession[];
    members: AttendanceMember[];
    records: { sessionId: string; userId: string; status: AttendanceStatus }[];
}

/** Terlambat jika scan lebih dari 15 menit setelah jam mulai kelas (WIB). */
export function isLate(scannedAt: Date, sessionDate: string, startTime: string): boolean {
    const start = new Date(`${sessionDate}T${startTime}+07:00`).getTime();
    return scannedAt.getTime() - start > LATE_AFTER_MINUTES * 60_000;
}

/** Peserta kelas: satu divisi dan satu angkatan. Kelas tanpa angkatan mencakup seluruh divisi. */
export function isClassMember(member: MemberScope, cls: ClassScope): boolean {
    if (member.divisionId !== cls.divisionId) return false;
    if (!cls.batchId) return true;
    return member.batchId === cls.batchId || member.batch === cls.batch?.code;
}

export function isInSemester(
    semesterId: string | null,
    sessionDate: string,
    semester: { id: string; startDate: string; endDate: string }
): boolean {
    if (semesterId) return semesterId === semester.id;
    return sessionDate >= semester.startDate && sessionDate <= semester.endDate;
}

const recordKey = (sessionId: string, userId: string) => `${sessionId}:${userId}`;

export function indexRecords(records: AttendanceData['records']) {
    return new Map(records.map((r) => [recordKey(r.sessionId, r.userId), r.status]));
}

export function findStatus(
    index: ReturnType<typeof indexRecords>,
    session: { id: string },
    member: { id: string }
) {
    return index.get(recordKey(session.id, member.id));
}

/**
 * Hasil yang masuk hitungan, atau null jika tidak dihitung: sesi masih dibuka, akun nonaktif,
 * tamu, atau pertemuan sebelum anggota bergabung.
 */
export function countedOutcome(
    member: AttendanceMember,
    session: AttendanceSession,
    status: AttendanceStatus | undefined
): AttendanceOutcome | null {
    if (session.isOpen || !member.isActive || !isClassMember(member, session.class)) return null;
    if (status) return status;
    return wibDateKey(member.createdAt) <= session.sessionDate ? 'ABSENT' : null;
}

export interface AttendanceTally {
    /** Termasuk yang terlambat. */
    present: number;
    late: number;
    excused: number;
    absent: number;
    /** Hadir + alfa; izin tidak ikut. */
    expected: number;
    /** 0..100, atau null jika belum ada yang bisa dihitung. */
    rate: number | null;
}

export function tallyOutcomes(outcomes: Iterable<AttendanceOutcome | null>): AttendanceTally {
    const count = { PRESENT: 0, LATE: 0, EXCUSED: 0, ABSENT: 0 };
    for (const outcome of outcomes) if (outcome) count[outcome]++;
    const present = count.PRESENT + count.LATE;
    const expected = present + count.ABSENT;
    return {
        present,
        late: count.LATE,
        excused: count.EXCUSED,
        absent: count.ABSENT,
        expected,
        rate: expected > 0 ? Math.round((present / expected) * 100) : null,
    };
}

export function tallyAttendance(
    { sessions, members, records }: AttendanceData,
    include: (session: AttendanceSession, member: AttendanceMember) => boolean = () => true
): AttendanceTally {
    const index = indexRecords(records);
    return tallyOutcomes(
        sessions.flatMap((session) =>
            members
                .filter((member) => include(session, member))
                .map((member) => countedOutcome(member, session, findStatus(index, session, member)))
        )
    );
}

const OUTCOME_CODES: Record<AttendanceOutcome, string> = {
    PRESENT: 'H',
    LATE: 'T',
    EXCUSED: 'I',
    ABSENT: 'A',
};

export type RecapSheet = { name: string; rows: (string | number | null)[][] };

/** Baris rekap satu kelas: anggota x pertemuan. Kolom terakhir sheet pertama berupa pecahan 0..1. */
export function buildClassRecap({ sessions, members, records }: AttendanceData): RecapSheet[] {
    const index = indexRecords(records);
    const sessionHeaders = sessions.map(
        (s) => `${s.sessionDate} ${s.topic}${s.isOpen ? ' (masih dibuka)' : ''}`
    );
    const identity = (m: AttendanceMember) => [m.fullName, m.barcodeId, m.batch];

    const isEnrolled = (m: AttendanceMember) =>
        m.isActive && sessions.some((s) => isClassMember(m, s.class));

    const recap: RecapSheet = {
        name: 'Rekap',
        rows: [
            [
                'Nama',
                'ID ISC',
                'Angkatan',
                ...sessionHeaders,
                'Hadir (termasuk terlambat)',
                'Terlambat',
                'Izin',
                'Alfa',
                'Persentase',
            ],
            ...members.filter(isEnrolled).map((member) => {
                const outcomes = sessions.map((session) =>
                    countedOutcome(member, session, findStatus(index, session, member))
                );
                const cells = sessions.map((session, i) => {
                    const shown = outcomes[i] ?? findStatus(index, session, member);
                    return shown ? OUTCOME_CODES[shown] : '-';
                });
                const { present, late, excused, absent, expected } = tallyOutcomes(outcomes);
                return [
                    ...identity(member),
                    ...cells,
                    present,
                    late,
                    excused,
                    absent,
                    expected > 0 ? present / expected : null,
                ];
            }),
            [],
            ['H = hadir, T = terlambat, I = izin/sakit, A = alfa, - = tidak dihitung.'],
            ['Persentase = hadir / (hadir + alfa). Sesi yang masih dibuka belum dihitung.'],
        ],
    };

    const outsiders = members.filter(
        (m) => !isEnrolled(m) && sessions.some((s) => findStatus(index, s, m))
    );
    if (outsiders.length === 0) return [recap];

    return [
        recap,
        {
            name: 'Di Luar Hitungan',
            rows: [
                ['Nama', 'ID ISC', 'Angkatan', 'Keterangan', ...sessionHeaders],
                ...outsiders.map((member) => [
                    ...identity(member),
                    member.isActive ? 'Tamu' : 'Akun nonaktif',
                    ...sessions.map((session) => {
                        const status = findStatus(index, session, member);
                        return status ? OUTCOME_CODES[status] : '-';
                    }),
                ]),
            ],
        },
    ];
}
