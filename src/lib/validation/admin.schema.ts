import { z } from 'zod';

export const batchSchema = z
    .string()
    .trim()
    .toUpperCase()
    .min(1, { message: 'Batch wajib diisi' })
    .max(20, { message: 'Batch maksimal 20 karakter' })
    .regex(/^[A-Z0-9][A-Z0-9._-]{0,19}$/, {
        message: 'Batch hanya boleh huruf kapital, angka, titik (.), strip (-), atau underscore (_)',
    });

export const optionalBarcodeIdSchema = z
    .string()
    .trim()
    .toUpperCase()
    .max(32, { message: 'ID ISC maksimal 32 karakter' })
    .regex(/^[A-Z0-9]*$/, { message: 'ID ISC hanya boleh huruf dan angka tanpa spasi' })
    .optional();

export const createUserAdminSchema = z.object({
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    batch: batchSchema,
    barcodeId: optionalBarcodeIdSchema,
    divisionId: z.string().uuid({ message: 'Divisi wajib dipilih' }).nullable().optional(),
    roleCodes: z.array(z.string()).min(1, { message: 'Minimal 1 role wajib dipilih' }),
});

export const updateUserAdminSchema = z.object({
    userId: z.string().uuid({ message: 'ID pengguna tidak valid' }),
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    batch: batchSchema,
    barcodeId: z
        .string()
        .trim()
        .toUpperCase()
        .min(3, { message: 'ID ISC minimal 3 karakter' })
        .max(32, { message: 'ID ISC maksimal 32 karakter' })
        .regex(/^[A-Z0-9]+$/, { message: 'ID ISC hanya boleh huruf dan angka tanpa spasi' }),
    divisionId: z.string().uuid({ message: 'Divisi tidak valid' }).nullable().optional(),
});

export const deleteUserAdminSchema = z.object({
    userId: z.string().uuid({ message: 'ID pengguna tidak valid' }),
});

export const createRoleSchema = z.object({
    code: z
        .string()
        .min(2, { message: 'Kode role minimal 2 karakter' })
        .max(50)
        .regex(/^[A-Z0-9_]+$/, { message: 'Kode role harus huruf kapital, angka, atau underscore' }),
    name: z.string().min(3, { message: 'Nama role minimal 3 karakter' }).max(100),
    description: z.string().max(255).optional(),
});

export const updateRoleSchema = z.object({
    roleId: z.string().uuid({ message: 'ID role tidak valid' }),
    name: z.string().min(3, { message: 'Nama role minimal 3 karakter' }).max(100),
    description: z.string().max(255).optional(),
});

export const deleteRoleSchema = z.object({
    roleId: z.string().uuid({ message: 'ID role tidak valid' }),
});

export type CreateUserAdminInput = z.infer<typeof createUserAdminSchema>;
export type UpdateUserAdminInput = z.infer<typeof updateUserAdminSchema>;
export type DeleteUserAdminInput = z.infer<typeof deleteUserAdminSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export const bulkImportUserItemSchema = z.object({
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    divisionCode: z.string().optional().nullable(),
    roleCodes: z.array(z.string()).default(['MEMBER']),
});

export type BulkImportUserItem = z.infer<typeof bulkImportUserItemSchema>;

export const createDivisionSchema = z.object({
    code: z
        .string()
        .trim()
        .toUpperCase()
        .min(2, { message: 'Kode divisi minimal 2 karakter' })
        .max(20)
        .regex(/^[A-Z0-9_]+$/, { message: 'Kode divisi hanya huruf kapital, angka, atau underscore' }),
    prefixCode: z
        .string()
        .trim()
        .regex(/^\d{2}$/, { message: 'Prefix barcode harus tepat 2 digit angka (contoh: 04)' }),
    name: z.string().trim().min(2, { message: 'Nama divisi minimal 2 karakter' }).max(100),
    description: z.string().max(500).optional(),
});

export const updateDivisionSchema = z.object({
    divisionId: z.string().uuid({ message: 'ID divisi tidak valid' }),
    prefixCode: z
        .string()
        .trim()
        .regex(/^\d{2}$/, { message: 'Prefix barcode harus tepat 2 digit angka' }),
    name: z.string().trim().min(2, { message: 'Nama divisi minimal 2 karakter' }).max(100),
    description: z.string().max(500).optional(),
});

export const deleteDivisionSchema = z.object({
    divisionId: z.string().uuid({ message: 'ID divisi tidak valid' }),
});

export const createBatchSchema = z.object({
    code: batchSchema,
    name: z.string().trim().min(2, { message: 'Nama batch minimal 2 karakter' }).max(100),
    batchType: z.enum(['REGULAR', 'ICC']).default('REGULAR'),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    semesterIds: z.array(z.string().uuid()).optional(),
    description: z.string().max(500).optional(),
    isActive: z.boolean().default(true),
});

export const updateBatchSchema = z.object({
    batchId: z.string().uuid({ message: 'ID batch tidak valid' }),
    code: batchSchema,
    name: z.string().trim().min(2, { message: 'Nama batch minimal 2 karakter' }).max(100),
    batchType: z.enum(['REGULAR', 'ICC']).default('REGULAR'),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    semesterIds: z.array(z.string().uuid()).optional(),
    description: z.string().max(500).optional(),
    isActive: z.boolean(),
});

export const createSemesterSchema = z.object({
    code: z
        .string()
        .trim()
        .min(2, { message: 'Kode semester minimal 2 karakter' })
        .max(30, { message: 'Kode semester maksimal 30 karakter' }),
    name: z.string().trim().min(3, { message: 'Nama semester minimal 3 karakter' }).max(120),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Tanggal mulai tidak valid' }),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Tanggal selesai tidak valid' }),
});

export const updateSemesterSchema = createSemesterSchema.extend({
    semesterId: z.string().uuid({ message: 'ID semester tidak valid' }),
});

export type CreateSemesterInput = z.infer<typeof createSemesterSchema>;
export type UpdateSemesterInput = z.infer<typeof updateSemesterSchema>;

export const deleteBatchSchema = z.object({
    batchId: z.string().uuid({ message: 'ID batch tidak valid' }),
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;

export const updateAttendanceStatusAdminSchema = z.object({
    attendanceId: z.string().uuid({ message: 'ID presensi tidak valid' }),
    status: z.enum(['PRESENT', 'LATE', 'EXCUSED'], { message: 'Status presensi tidak valid' }),
});

export const deleteAttendanceAdminSchema = z.object({
    attendanceId: z.string().uuid({ message: 'ID presensi tidak valid' }),
});

export const deleteClassAdminSchema = z.object({
    classId: z.string().uuid({ message: 'ID kelas tidak valid' }),
});

export const deleteSessionAdminSchema = z.object({
    sessionId: z.string().uuid({ message: 'ID sesi tidak valid' }),
});

export const deleteCashTransactionAdminSchema = z.object({
    transactionId: z.string().uuid({ message: 'ID transaksi kas tidak valid' }),
});

export type CreateDivisionInput = z.infer<typeof createDivisionSchema>;
export type UpdateDivisionInput = z.infer<typeof updateDivisionSchema>;
export type UpdateAttendanceStatusAdminInput = z.infer<typeof updateAttendanceStatusAdminSchema>;
