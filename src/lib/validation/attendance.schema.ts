import { z } from 'zod';

// ISC + 2 digit tahun + 2 digit kode divisi + minimal 3 digit sequence. Contoh: ISC2601009
export const BARCODE_ID_PATTERN = /^ISC\d{7,}$/;

// Nama format mengikuti `formatName` dari html5-qrcode.
export const SCANNED_FORMATS = ['QR_CODE', 'CODE_128'] as const;

export const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'EXCUSED'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
    PRESENT: 'Hadir (PRESENT)',
    LATE: 'Terlambat (LATE)',
    EXCUSED: 'Izin / Sakit (EXCUSED)',
};

export const scanAttendanceSchema = z.object({
    sessionId: z.uuid({ message: 'Pilih sesi yang valid' }),
    code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(BARCODE_ID_PATTERN, { message: 'Kode kartu tidak dikenali' }),
    format: z.enum(SCANNED_FORMATS, { message: 'Format kode tidak didukung' }),
    // Dibuat perangkat, supaya scan offline bisa dikirim ulang dengan aman.
    id: z.uuid({ message: 'ID scan tidak valid' }),
    scannedAt: z.iso.datetime({ message: 'Waktu scan tidak valid' }),
});

export const recordManualAttendanceSchema = z.object({
    sessionId: z.uuid({ message: 'Sesi pertemuan tidak valid' }),
    userId: z.uuid({ message: 'Pilih anggota yang valid' }),
    status: z.enum(ATTENDANCE_STATUSES, { message: 'Pilih status kehadiran yang valid' }),
});

export const updateAttendanceStatusSchema = z.object({
    status: z.enum(ATTENDANCE_STATUSES, { message: 'Pilih status kehadiran yang valid' }),
});

export type ScanAttendanceInput = z.infer<typeof scanAttendanceSchema>;
export type RecordManualAttendanceInput = z.infer<typeof recordManualAttendanceSchema>;
