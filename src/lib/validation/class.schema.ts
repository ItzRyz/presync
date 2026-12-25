import { z } from 'zod';

export const DAYS_OF_WEEK = [
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY',
] as const;

export const DAY_LABELS: Record<(typeof DAYS_OF_WEEK)[number], string> = {
    MONDAY: 'Senin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Kamis',
    FRIDAY: 'Jumat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Minggu',
};

// HTML <input type="time"> mengirim "HH:MM"; Postgres `time` menerima format ini langsung.
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Format jam tidak valid (HH:MM)' });

export const createClassSchema = z
    .object({
        name: z.string().trim().min(3, { message: 'Nama kelas minimal 3 karakter' }).max(255),
        description: z.string().trim().max(1000).optional().transform((v) => v || undefined),
        divisionId: z.uuid({ message: 'Pilih divisi yang valid' }),
        batchId: z
            .union([z.uuid({ message: 'Batch tidak valid' }), z.literal('')])
            .optional()
            .transform((v) => v || undefined),
        dayOfWeek: z.enum(DAYS_OF_WEEK, { message: 'Pilih hari yang valid' }),
        startTime: timeSchema,
        endTime: timeSchema,
    })
    // "HH:MM" dengan zero-padding bisa dibandingkan secara leksikografis.
    .refine((data) => data.endTime > data.startTime, {
        message: 'Jam selesai harus setelah jam mulai',
        path: ['endTime'],
    });

export const updateClassSchema = createClassSchema;

export const toggleClassActiveSchema = z.object({
    isActive: z.boolean(),
});

export const createSessionSchema = z.object({
    classId: z.uuid({ message: 'Kelas tidak valid' }),
    topic: z.string().trim().min(3, { message: 'Topik minimal 3 karakter' }).max(255),
    sessionDate: z.iso.date({ message: 'Tanggal tidak valid' }),
});

export const setSessionOpenSchema = z.object({
    isOpen: z.boolean(),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateSessionInput = z.infer<typeof createSessionSchema>;
/** Isi form sebelum divalidasi server. */
export type CreateClassFormValues = z.input<typeof createClassSchema>;
export type CreateSessionFormValues = z.input<typeof createSessionSchema>;
