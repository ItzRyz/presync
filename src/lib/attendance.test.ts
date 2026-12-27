import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    buildClassRecap,
    isClassMember,
    isLate,
    tallyAttendance,
    type AttendanceData,
    type AttendanceMember,
    type AttendanceSession,
} from './attendance';
import { scanAttendanceSchema, type AttendanceStatus } from './validation/attendance.schema';

const cls = { id: 'c', semesterId: null, divisionId: 'web', batchId: 'b3', batch: { code: '03' } };

const session = (n: number, extra: Partial<AttendanceSession> = {}): AttendanceSession => ({
    id: `s${n}`,
    topic: `Topik ${n}`,
    sessionDate: `2026-10-${String(n).padStart(2, '0')}`,
    isOpen: false,
    class: cls,
    ...extra,
});

const member = (id: string, extra: Partial<AttendanceMember> = {}): AttendanceMember => ({
    id,
    fullName: id,
    barcodeId: id,
    divisionId: 'web',
    batchId: 'b3',
    batch: '03',
    isActive: true,
    createdAt: new Date('2026-09-01T00:00:00Z'),
    ...extra,
});

const records = (userId: string, statuses: (AttendanceStatus | null)[]): AttendanceData['records'] =>
    statuses.flatMap((status, i) => (status ? [{ sessionId: `s${i + 1}`, userId, status }] : []));

test('terlambat baru setelah lewat 15 menit WIB', () => {
    assert.equal(isLate(new Date('2026-10-01T12:15:00Z'), '2026-10-01', '19:00:00'), false);
    assert.equal(isLate(new Date('2026-10-01T12:15:01Z'), '2026-10-01', '19:00:00'), true);
    assert.equal(isLate(new Date('2026-10-01T11:00:00Z'), '2026-10-01', '19:00:00'), false);
});

test('peserta kelas ditentukan divisi dan angkatan', () => {
    assert.equal(isClassMember(member('a'), cls), true);
    assert.equal(isClassMember(member('a', { batchId: null }), cls), true);
    assert.equal(isClassMember(member('a', { batchId: 'b1', batch: '01' }), cls), false);
    assert.equal(isClassMember(member('a', { divisionId: 'ml' }), cls), false);
    const wholeDivision = { ...cls, batchId: null, batch: null };
    assert.equal(isClassMember(member('a', { batchId: 'b1', batch: '01' }), wholeDivision), true);
});

test('10 pertemuan, 8 hadir (1 terlambat), 1 izin, 1 alfa = 89%', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => session(i + 1));
    const statuses: (AttendanceStatus | null)[] = [
        ...Array<AttendanceStatus>(7).fill('PRESENT'),
        'LATE',
        'EXCUSED',
        null,
    ];
    assert.deepEqual(
        tallyAttendance({ sessions, members: [member('a')], records: records('a', statuses) }),
        { present: 8, late: 1, excused: 1, absent: 1, expected: 9, rate: 89 }
    );
});

test('sesi terbuka, tamu, akun nonaktif, dan pertemuan sebelum bergabung tidak dihitung', () => {
    const data: AttendanceData = {
        sessions: [session(1), session(2), session(3, { isOpen: true })],
        members: [
            // Bergabung 2 Oktober WIB, walau masih 1 Oktober menurut UTC.
            member('baru', { createdAt: new Date('2026-10-01T18:00:00Z') }),
            member('tamu', { divisionId: 'ml' }),
            member('nonaktif', { isActive: false }),
        ],
        records: [
            ...records('tamu', ['PRESENT', 'PRESENT']),
            ...records('nonaktif', ['PRESENT']),
            ...records('baru', [null, null, 'PRESENT']),
        ],
    };
    const tally = tallyAttendance(data);
    assert.equal(tally.absent, 1);
    assert.equal(tally.present, 0);

    const [recap, outsiders] = buildClassRecap(data);
    assert.deepEqual(recap.rows[1], ['baru', 'baru', '03', '-', 'A', 'H', 0, 0, 0, 1, 0]);
    assert.deepEqual(
        outsiders.rows.slice(1).map((row) => row.slice(3)),
        [
            ['Tamu', 'H', 'H', '-'],
            ['Akun nonaktif', 'H', '-', '-'],
        ]
    );
});

test('belum ada data menghasilkan null, bukan 100%', () => {
    assert.equal(tallyAttendance({ sessions: [], members: [], records: [] }).rate, null);
});

test('ID anggota di atas nomor 999 tetap bisa di-scan', () => {
    const id = '7f0c1c5e-3f3b-4d7a-9a53-0c1f2f7b8a11';
    const input = { id, sessionId: id, format: 'QR_CODE', scannedAt: '2026-10-05T01:00:00.000Z' };
    assert.equal(scanAttendanceSchema.safeParse({ ...input, code: 'ISC26011000' }).success, true);
    assert.equal(scanAttendanceSchema.safeParse({ ...input, code: 'ISC260100' }).success, false);
});
